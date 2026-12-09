import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, NotFoundException, Post, Req } from '@nestjs/common';
import type { RequisicaoAutenticada, Papel } from '../auth/auth.guard';
import { Papeis } from '../auth/auth.guard';
import { emailNormalizado, gerarHashSenha, validarSenhaNova } from '../auth/seguranca';
import { PrismaService } from '../prisma.service';

function inteiro(valor: unknown, nome: string): number {
  if (typeof valor !== 'number' || !Number.isSafeInteger(valor) || valor < 1) throw new BadRequestException(`${nome} inválido`);
  return valor;
}

@Papeis('ADMIN_GERAL')
@Controller('admin')
export class AdminController {
  constructor(private readonly db: PrismaService) {}

  @Get('usuarios')
  usuarios() {
    return this.db.$queryRaw<Array<{ id: number; email: string; papel: Papel; pessoaId: number | null; ativo: boolean }>>`
      SELECT id, email, papel, pessoa_id AS "pessoaId", ativo FROM usuarios ORDER BY id
    `;
  }

  @Get('pessoas-resumo')
  pessoas() {
    return this.db.$queryRaw<Array<{ id: number; nome: string }>>`
      SELECT id, nome FROM pessoas ORDER BY nome, id LIMIT 500
    `;
  }

  @Post('usuarios')
  async criarUsuario(@Body() corpo: { email?: unknown; senha?: unknown; papel?: unknown; pessoaId?: unknown }, @Req() req: RequisicaoAutenticada) {
    let email: string;
    let senha: string;
    try { email = emailNormalizado(corpo?.email); senha = validarSenhaNova(corpo?.senha); }
    catch (e) { throw new BadRequestException(e instanceof Error ? e.message : 'Dados inválidos'); }
    const papel = corpo?.papel;
    if (papel !== 'ADMIN_GERAL' && papel !== 'COORDENADOR' && papel !== 'PESSOA') throw new BadRequestException('Papel inválido');
    const pessoaId = corpo?.pessoaId == null ? null : inteiro(corpo.pessoaId, 'pessoaId');
    if (papel === 'PESSOA' && !pessoaId) throw new BadRequestException('Pessoa deve estar vinculada ao cadastro de pessoas');
    if (pessoaId) {
      const achou = await this.db.$queryRaw<Array<{ id: number }>>`SELECT id FROM pessoas WHERE id=${pessoaId}`;
      if (!achou.length) throw new BadRequestException('Pessoa não encontrada');
    }
    const existente = await this.db.$queryRaw<Array<{ id: number }>>`
      SELECT id FROM usuarios WHERE email=${email} OR (${pessoaId}::integer IS NOT NULL AND pessoa_id=${pessoaId}::integer) LIMIT 1
    `;
    if (existente.length) throw new ConflictException('E-mail ou pessoa já possui conta');
    const hash = await gerarHashSenha(senha);
    try {
      // Conta e auditoria são atômicas: se o registro de auditoria falhar,
      // a nova conta também será revertida pelo PostgreSQL.
      return await this.db.$transaction(async tx => {
        const inseridos = await tx.$queryRaw<Array<{ id: number; email: string; papel: Papel }>>`
          INSERT INTO usuarios(email, senha_hash, papel, pessoa_id)
          VALUES (${email}, ${hash}, ${papel}, ${pessoaId})
          RETURNING id, email, papel
        `;
        await tx.$executeRaw`
          INSERT INTO auditoria_acessos(ator_usuario_id, alvo_usuario_id, operacao)
          VALUES (${req.usuario.id}, ${inseridos[0].id}, 'CRIAR_CONTA')
        `;
        return inseridos[0];
      });
    } catch (erro) {
      // Apenas colisões de unicidade geram 409; outros erros não podem
      // ser mascarados como conta duplicada.
      const e = erro as { code?: string; meta?: { code?: string } };
      if (e?.code === 'P2002' || e?.code === '23505' || e?.meta?.code === '23505')
        throw new ConflictException('E-mail ou pessoa já possui conta');
      throw erro;
    }
  }

  // Fase 9: consulta de confirmação de vínculos (somente ADMIN_GERAL).
  @Get('coordenacoes')
  coordenacoes() {
    return this.db.$queryRaw<Array<{ usuarioId: number; eventoId: number; email: string; evento: string }>>`
      SELECT c.usuario_id AS "usuarioId", c.evento_id AS "eventoId",
             u.email, e.nome AS evento
      FROM coordenacoes_evento c
      JOIN usuarios u ON u.id = c.usuario_id
      JOIN eventos e ON e.id = c.evento_id
      ORDER BY u.email, e.nome, c.usuario_id, c.evento_id
    `;
  }

  // Fase 10: somente o Administrador Geral pode alterar a situacao de contas.
  // Conta ADMIN_GERAL nunca pode ser desativada por esta rota.
  @Post('usuarios/estado')
  async estado(@Body() corpo: { usuarioId?: unknown; ativo?: unknown }, @Req() req: RequisicaoAutenticada) {
    const usuarioId = inteiro(corpo?.usuarioId, 'usuarioId');
    if (typeof corpo?.ativo !== 'boolean') throw new BadRequestException('Informe ativo como booleano');
    const ativo = corpo.ativo;
    if (usuarioId === req.usuario.id) throw new ForbiddenException('Nao e permitido alterar a propria conta por esta operacao');
    return this.db.$transaction(async tx => {
      const encontrados = await tx.$queryRaw<Array<{ id: number; papel: Papel; ativo: boolean }>>`
        SELECT id, papel, ativo FROM usuarios WHERE id=${usuarioId} FOR UPDATE
      `;
      const usuario = encontrados[0];
      if (!usuario) throw new NotFoundException('Conta nao encontrada');
      if (usuario.papel === 'ADMIN_GERAL') throw new ForbiddenException('Contas de Administrador Geral nao podem ser desativadas por esta tela');
      if (usuario.ativo === ativo) return { ok: true, usuarioId, ativo, alterado: false };
      await tx.$executeRaw`UPDATE usuarios SET ativo=${ativo}, atualizado_em=now() WHERE id=${usuarioId}`;
      if (!ativo) {
        await tx.$executeRaw`
          UPDATE sessoes_usuarios SET revogada_em=now()
          WHERE usuario_id=${usuarioId} AND revogada_em IS NULL
        `;
      }
      const operacao = ativo ? 'REATIVAR' : 'DESATIVAR';
      await tx.$executeRaw`
        INSERT INTO auditoria_acessos(ator_usuario_id,alvo_usuario_id,operacao)
        VALUES (${req.usuario.id},${usuarioId},${operacao})
      `;
      return { ok: true, usuarioId, ativo, alterado: true };
    });
  }

  @Post('coordenacoes/remover')
  async removerCoordenacao(@Body() corpo: { usuarioId?: unknown; eventoId?: unknown }, @Req() req: RequisicaoAutenticada) {
    const usuarioId = inteiro(corpo?.usuarioId, 'usuarioId');
    const eventoId = inteiro(corpo?.eventoId, 'eventoId');
    return this.db.$transaction(async tx => {
      const removidos = await tx.$queryRaw<Array<{ usuario_id: number }>>`
        DELETE FROM coordenacoes_evento WHERE usuario_id=${usuarioId} AND evento_id=${eventoId}
        RETURNING usuario_id
      `;
      if (!removidos.length) throw new NotFoundException('Vinculo nao encontrado');
      await tx.$executeRaw`
        INSERT INTO auditoria_acessos(ator_usuario_id,alvo_usuario_id,evento_id,operacao)
        VALUES (${req.usuario.id},${usuarioId},${eventoId},'REMOVER_VINCULO')
      `;
      return { ok: true, usuarioId, eventoId };
    });
  }

  @Get('auditoria-acessos')
  auditoriaAcessos() {
    return this.db.$queryRaw<Array<{
      id: bigint; operacao: string; usuarioId: number; email: string;
      eventoId: number | null; realizadoEm: Date; realizadoPor: string;
    }>>`
      SELECT a.id, a.operacao, a.alvo_usuario_id AS "usuarioId", u.email,
             a.evento_id AS "eventoId", a.realizado_em AS "realizadoEm",
             ator.email AS "realizadoPor"
      FROM auditoria_acessos a
      JOIN usuarios u ON u.id=a.alvo_usuario_id
      JOIN usuarios ator ON ator.id=a.ator_usuario_id
      ORDER BY a.id DESC LIMIT 50
    `.then(dados => dados.map(({id, ...resto}) => ({...resto, id: id.toString()})));
  }

  @Post('coordenacoes')
  async atribuir(@Body() corpo: { usuarioId?: unknown; eventoId?: unknown }, @Req() req: RequisicaoAutenticada) {
    const usuarioId = inteiro(corpo?.usuarioId, 'usuarioId');
    const eventoId = inteiro(corpo?.eventoId, 'eventoId');
    return this.db.$transaction(async tx => {
      // Locks compartilhados evitam validar um coordenador que esteja
      // sendo desativado simultaneamente.
      const elegivel = await tx.$queryRaw<Array<{ id: number }>>`
        SELECT id FROM usuarios WHERE id=${usuarioId}
          AND papel='COORDENADOR' AND ativo=TRUE FOR SHARE
      `;
      const evento = await tx.$queryRaw<Array<{ id: number }>>`
        SELECT id FROM eventos WHERE id=${eventoId} FOR SHARE
      `;
      if (!elegivel.length || !evento.length)
        throw new BadRequestException('Coordenador ou evento inválido');
      const inseridos = await tx.$queryRaw<Array<{ usuario_id: number }>>`
        INSERT INTO coordenacoes_evento(usuario_id, evento_id)
        VALUES (${usuarioId}, ${eventoId})
        ON CONFLICT DO NOTHING RETURNING usuario_id
      `;
      // Repetir a mesma atribuição não gera eventos falsos na auditoria.
      if (inseridos.length) {
        await tx.$executeRaw`
          INSERT INTO auditoria_acessos(ator_usuario_id, alvo_usuario_id, evento_id, operacao)
          VALUES (${req.usuario.id}, ${usuarioId}, ${eventoId}, 'ATRIBUIR_VINCULO')
        `;
      }
      return { ok: true, usuarioId, eventoId, alterado: inseridos.length > 0 };
    });
  }
}
