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
    return this.db.$queryRaw<Array<{ id: number; email: string; papel: Papel; pessoaId: number | null; pessoaNome: string | null; ativo: boolean }>>`
      SELECT u.id, u.email, u.papel, u.pessoa_id AS "pessoaId", p.nome AS "pessoaNome", u.ativo FROM usuarios u LEFT JOIN pessoas p ON p.id=u.pessoa_id ORDER BY u.id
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

  // ChamaFe 3.7: alterar o perfil SEM criar outra conta ou perder o vinculo Pessoa.
  // O guard de ADMIN_GERAL, o lock e a auditoria valem para promocoes e rebaixamentos.
  @Post('usuarios/papel')
  async alterarPapel(@Body() corpo: unknown, @Req() req: RequisicaoAutenticada) {
    if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo))
      throw new BadRequestException('Dados invalidos');
    const dados = corpo as Record<string, unknown>;
    const chaves = Object.keys(dados);
    if (chaves.length !== 2 || chaves.some(c => !['usuarioId', 'papel'].includes(c)))
      throw new BadRequestException('Campos nao permitidos');
    const usuarioId = inteiro(dados.usuarioId, 'usuarioId');
    const papel = dados.papel;
    if (papel !== 'ADMIN_GERAL' && papel !== 'COORDENADOR' && papel !== 'PESSOA')
      throw new BadRequestException('Perfil invalido');
    if (usuarioId === req.usuario.id)
      throw new ForbiddenException('Voce nao pode alterar seu proprio perfil');

    return this.db.$transaction(async tx => {
      // Serializar mudancas e revalidar o administrador dentro da transacao.
      await tx.$queryRaw<Array<{ executado: boolean }>>`
        SELECT pg_advisory_xact_lock(7145, 36) IS NULL AS executado`;
      const autor = await tx.$queryRaw<Array<{id: number}>>`
        SELECT id FROM usuarios WHERE id=${req.usuario.id}
        AND papel='ADMIN_GERAL' AND ativo=TRUE FOR SHARE`;
      if (!autor.length) throw new ForbiddenException('Permissao de administrador revogada');
      const rows = await tx.$queryRaw<Array<{
        id: number; papel: Papel; pessoa_id: number | null; ativo: boolean;
      }>>`SELECT id, papel, pessoa_id, ativo FROM usuarios WHERE id=${usuarioId} FOR UPDATE`;
      const alvo = rows[0];
      if (!alvo) throw new NotFoundException('Conta inexistente');
      if (!alvo.ativo) throw new ConflictException('Reative a conta antes de alterar o perfil');
      if (alvo.papel === papel) return { ok: true, usuarioId, papel, alterado: false };
      if (papel === 'PESSOA' && alvo.pessoa_id === null)
        throw new BadRequestException('Esta conta nao esta vinculada a uma Pessoa. Vincule o cadastro antes de rebaixar');
      if (alvo.papel === 'ADMIN_GERAL') {
        const contagem = await tx.$queryRaw<Array<{total: number}>>`
          SELECT count(*)::integer AS total FROM usuarios
          WHERE papel='ADMIN_GERAL' AND ativo=TRUE`;
        if (contagem[0].total <= 1)
          throw new ForbiddenException('Nao e permitido remover o ultimo administrador ativo');
      }
      // Sem papel de coordenador, os vinculos anteriores nao podem reaparecer.
      if (papel !== 'COORDENADOR') {
        await tx.$executeRaw`DELETE FROM coordenacoes_evento WHERE usuario_id=${usuarioId}`;
        await tx.$executeRaw`DELETE FROM coordenacoes_areas WHERE usuario_id=${usuarioId}`;
      }
      await tx.$executeRaw`
        UPDATE usuarios SET papel=${papel}, atualizado_em=now() WHERE id=${usuarioId}`;
      // Nao reaproveitar sessao antiga com privilegios novos ou antigos.
      await tx.$executeRaw`
        UPDATE sessoes_usuarios SET revogada_em=now()
        WHERE usuario_id=${usuarioId} AND revogada_em IS NULL`;
      await tx.$executeRaw`
        INSERT INTO auditoria_acessos
          (ator_usuario_id, alvo_usuario_id, operacao, papel_anterior, papel_novo)
        VALUES (${req.usuario.id}, ${usuarioId}, 'ALTERAR_PAPEL', ${alvo.papel}, ${papel})`;
      return {
        ok: true, usuarioId, papel, papelAnterior: alvo.papel,
        alterado: true, sessoesRevogadas: true,
      };
    });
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
      papelAnterior: Papel | null; papelNovo: Papel | null;
    }>>`
      SELECT a.id, a.operacao, a.alvo_usuario_id AS "usuarioId", u.email,
             a.evento_id AS "eventoId", a.papel_anterior AS "papelAnterior", a.papel_novo AS "papelNovo", a.realizado_em AS "realizadoEm",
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
