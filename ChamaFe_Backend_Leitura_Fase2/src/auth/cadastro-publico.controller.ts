import {
  BadRequestException, ConflictException, Controller, HttpCode,
  HttpException, HttpStatus, Post, Body, Req, Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { PrismaService } from '../prisma.service';
import { Publico } from './auth.guard';
import {
  COOKIE, TEMPO_SESSAO_MS, criarToken, emailNormalizado,
  gerarHashSenha, resumirToken, validarSenhaNova,
} from './seguranca';

// Bloqueio mínimo para desenvolvimento. Em produção, rate limit compartilhado,
// proteção antibots e confirmação de e-mail são obrigatórios antes da exposição pública.
const limites = new Map<string, { quantidade: number; inicio: number }>();
const JANELA_MS = 15 * 60 * 1000;

function limitar(ip: string): void {
  const chave = ip.slice(0, 100);
  const agora = Date.now();
  if (limites.size > 3000) limites.clear();
  const anterior = limites.get(chave);
  if (!anterior || agora - anterior.inicio > JANELA_MS) {
    limites.set(chave, { quantidade: 1, inicio: agora });
    return;
  }
  if (anterior.quantidade >= 5) {
    throw new HttpException('Muitas tentativas de cadastro. Tente novamente mais tarde.', HttpStatus.TOO_MANY_REQUESTS);
  }
  anterior.quantidade += 1;
}

function validar(body: unknown): { nome: string; email: string; senha: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Informe nome, e-mail e senha.');
  }
  const dados = body as Record<string, unknown>;
  if (Object.keys(dados).some((k) => !['nome', 'email', 'senha'].includes(k))) {
    throw new BadRequestException('Campos não permitidos no cadastro público.');
  }
  const nome = typeof dados.nome === 'string' ? dados.nome.trim().replace(/\s+/g, ' ') : '';
  if (nome.length < 2 || nome.length > 160 || !/\p{L}/u.test(nome) || /[\x00-\x1F\x7F]/.test(nome)) {
    throw new BadRequestException('Informe seu nome completo (2 a 160 caracteres).');
  }
  try {
    return { nome, email: emailNormalizado(dados.email), senha: validarSenhaNova(dados.senha) };
  } catch (erro) {
    throw new BadRequestException(erro instanceof Error ? erro.message : 'E-mail ou senha inválidos.');
  }
}

function duplicado(erro: unknown): boolean {
  const e = erro as { code?: string; meta?: { code?: string; message?: string }; cause?: { code?: string } };
  return ['23505', 'P2002'].includes(e?.code ?? '') ||
    ['23505', 'P2002'].includes(e?.meta?.code ?? '') ||
    e?.cause?.code === '23505' ||
    /duplicate key|unique constraint/i.test(String(e?.meta?.message ?? ''));
}

@Publico()
@Controller('auth')
export class CadastroPublicoController {
  constructor(private readonly db: PrismaService) {}

  @Post('cadastro')
  @HttpCode(201)
  async cadastrar(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    limitar(req.ip ?? 'desconhecido');
    const { nome, email, senha } = validar(body);
    const hashSenha = await gerarHashSenha(senha);

    try {
      // Pessoa + usuário + auditoria + sessão em uma única transação: nenhuma conta órfã.
      // Sem papel, ID de pessoa, permissões ou status vindos do navegador.
      const resultado = await this.db.$transaction(async (tx) => {
        const jaExisteUsuario = await tx.$queryRaw<Array<{ id: number }>>`
          SELECT id FROM usuarios WHERE email=${email} LIMIT 1
        `;
        // Nunca reivindicar um cadastro anterior apenas conhecendo o e-mail:
        // isso permitiria a um terceiro assumir dados existentes.
        const jaExistePessoa = await tx.$queryRaw<Array<{ id: number }>>`
          SELECT id FROM pessoas WHERE lower(btrim(email))=${email} LIMIT 1
        `;
        if (jaExisteUsuario.length || jaExistePessoa.length) {
          throw new ConflictException('Este e-mail já está cadastrado. Tente entrar ou recuperar o acesso.');
        }
        const pessoas = await tx.$queryRaw<Array<{ id: number }>>`
          INSERT INTO pessoas(nome, email) VALUES (${nome}, ${email}) RETURNING id
        `;
        const pessoaId = pessoas[0].id;
        const usuarios = await tx.$queryRaw<Array<{ id: number; email: string }>>`
          INSERT INTO usuarios(email, senha_hash, papel, pessoa_id, ativo)
          VALUES (${email}, ${hashSenha}, 'PESSOA', ${pessoaId}, TRUE)
          RETURNING id, email
        `;
        await tx.$executeRaw`
          INSERT INTO auditoria_operacoes(usuario_id, entidade, entidade_id, acao, resumo)
          VALUES (${usuarios[0].id}, 'pessoas', ${pessoaId}, 'CRIAR', ${JSON.stringify({ origem: 'autocadastro' })}::jsonb)
        `;
        const token = criarToken();
        const expiraEm = new Date(Date.now() + TEMPO_SESSAO_MS);
        await tx.$executeRaw`
          INSERT INTO sessoes_usuarios(usuario_id, token_hash, expira_em)
          VALUES (${usuarios[0].id}, ${resumirToken(token)}, ${expiraEm})
        `;
        return {
          token,
          usuario: { id: usuarios[0].id, email: usuarios[0].email,
            papel: 'PESSOA' as const, pessoaId, eventosCoordenados: [] as number[] },
        };
      });

      res.cookie(COOKIE, resultado.token, {
        httpOnly: true,
        sameSite: 'strict',
        secure: process.env.NODE_ENV === 'production',
        path: '/api',
        maxAge: TEMPO_SESSAO_MS,
      });
      return { usuario: resultado.usuario };
    } catch (erro) {
      if (erro instanceof HttpException) throw erro;
      if (duplicado(erro)) {
        throw new ConflictException('Este e-mail já está cadastrado. Tente entrar ou recuperar o acesso.');
      }
      // Não expor dados internos, SQL nem informações pessoais.
      throw new HttpException('Não foi possível criar a conta. Tente novamente.', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
