import { HttpException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { criarToken, emailNormalizado, resumirToken, senhaCorretaOuFicticia, TEMPO_SESSAO_MS } from './seguranca';
import type { UsuarioSessao, RequisicaoAutenticada, Papel } from './auth.guard';

// Limitador básico por processo para desenvolvimento local. Em produção, usar Redis/proxy.
const falhas = new Map<string, { qtd: number; desde: number }>();
const JANELA = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(private readonly db: PrismaService) {}

  async entrar(emailBruto: unknown, senhaBruta: unknown, ip: string): Promise<{ token: string; usuario: UsuarioSessao }> {
    let email: string;
    try { email = emailNormalizado(emailBruto); } catch { throw new UnauthorizedException('Credenciais inválidas'); }
    const senha = typeof senhaBruta === 'string' && senhaBruta.length <= 128 ? senhaBruta : '';
    const chave = `${ip.slice(0, 80)}|${email}`;
    const agora = Date.now();
    if (falhas.size > 5000) falhas.clear();
    const atual = falhas.get(chave);
    if (atual && agora - atual.desde < JANELA && atual.qtd >= 5) {
      throw new HttpException('Muitas tentativas. Tente novamente mais tarde.', 429);
    }
    const rows = await this.db.$queryRaw<Array<{ id: number; email: string; papel: Papel; pessoa_id: number | null; senha_hash: string }>>`
      SELECT id, email, papel, pessoa_id, senha_hash FROM usuarios
      WHERE email=${email} AND ativo=TRUE LIMIT 1
    `;
    const linha = rows[0];
    const valido = await senhaCorretaOuFicticia(senha, linha?.senha_hash ?? null);
    if (!valido || !linha) {
      if (!atual || agora - atual.desde >= JANELA) falhas.set(chave, { qtd: 1, desde: agora });
      else falhas.set(chave, { qtd: atual.qtd + 1, desde: atual.desde });
      throw new UnauthorizedException('Credenciais inválidas');
    }
    falhas.delete(chave);
    const token = criarToken();
    const hash = resumirToken(token);
    const expiraEm = new Date(Date.now() + TEMPO_SESSAO_MS);
    await this.db.$executeRaw`
      INSERT INTO sessoes_usuarios(usuario_id, token_hash, expira_em)
      VALUES (${linha.id}, ${hash}, ${expiraEm})
    `;
    return {
      token,
      usuario: { id: linha.id, email: linha.email, papel: linha.papel, pessoaId: linha.pessoa_id },
    };
  }

  async sair(req: RequisicaoAutenticada): Promise<void> {
    await this.db.$executeRaw`
      UPDATE sessoes_usuarios SET revogada_em=now()
      WHERE token_hash=${req.tokenHash} AND revogada_em IS NULL
    `;
  }

  async informacoes(usuario: UsuarioSessao) {
    const eventos = usuario.papel === 'COORDENADOR'
      ? await this.db.$queryRaw<Array<{ eventoId: number }>>`
          SELECT evento_id AS "eventoId" FROM coordenacoes_evento
          WHERE usuario_id=${usuario.id} ORDER BY evento_id
        `
      : [];
    return { ...usuario, eventosCoordenados: eventos.map((x) => x.eventoId) };
  }
}
