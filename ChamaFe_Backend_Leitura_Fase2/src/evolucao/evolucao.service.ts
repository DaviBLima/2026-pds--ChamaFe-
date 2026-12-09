import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { UsuarioSessao } from '../auth/auth.guard';

function idValido(v: unknown): number {
  if (typeof v !== 'number' && (typeof v !== 'string' || !/^[1-9]\d*$/.test(v)))
    throw new BadRequestException('ID inválido');
  const n = Number(v);
  if (!Number.isSafeInteger(n)||n<1||n>2147483647) throw new BadRequestException('ID inválido');
  return n;
}
@Injectable()
export class EvolucaoService {
 constructor(private readonly db: PrismaService) {}
 areas() {
  return this.db.$queryRaw<Array<{id:number;nome:string}>>`
    SELECT id,nome FROM areas_servico WHERE ativo=TRUE ORDER BY nome`;
 }
 async historico(user: UsuarioSessao) {
  if (!user.pessoaId) throw new ConflictException('Vincule sua conta a uma pessoa para consultar o histórico');
  // Não confundir inscrição/escalamento com comparecimento comprovado.
  return this.db.$queryRaw<Array<{evento_id:number;evento:string;tipo_evento:string;data_inicio:Date;data_fim:Date;papel:string;area:string|null;resultado:string}>>`
   SELECT c.evento_id,e.nome AS evento,t.nome AS tipo_evento,e.data_inicio,e.data_fim,
     'Campista'::text AS papel,NULL::text AS area,
     CASE WHEN pc.situacao IS NOT NULL THEN pc.situacao
          WHEN e.data_fim < (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN 'Presença não confirmada'
          ELSE ('Inscrição: ' || c.status_inscricao) END AS resultado
   FROM campistas c JOIN eventos e ON e.id=c.evento_id
   JOIN tipos_evento t ON t.id=e.tipo_evento_id
   LEFT JOIN presencas_campistas pc ON pc.campista_id=c.id
   WHERE c.pessoa_id=${user.pessoaId}
   UNION ALL
   SELECT es.evento_id,e.nome,t.nome,e.data_inicio,e.data_fim,
     'Servo'::text,es.equipe::text,
     CASE WHEN ap.situacao IS NOT NULL THEN ap.situacao
          WHEN e.data_fim < (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN 'Presença não confirmada'
          ELSE 'Escalado' END
   FROM escalas es JOIN servos s ON s.id=es.servo_id
   JOIN eventos e ON e.id=es.evento_id JOIN tipos_evento t ON t.id=e.tipo_evento_id
   LEFT JOIN apontamentos_presenca ap ON ap.evento_id=es.evento_id AND ap.servo_id=es.servo_id
   WHERE s.pessoa_id=${user.pessoaId}
   ORDER BY data_inicio DESC,evento_id DESC,papel LIMIT 300`;
 }
 async atribuicoesAreas(user:UsuarioSessao) {
  return this.db.$queryRaw<Array<{usuario_id:number;email:string;area_id:number;area:string}>>`
    SELECT ca.usuario_id,u.email,ca.area_id,a.nome AS area
    FROM coordenacoes_areas ca JOIN usuarios u ON u.id=ca.usuario_id
    JOIN areas_servico a ON a.id=ca.area_id
    WHERE ${user.papel==='ADMIN_GERAL'}::boolean OR ca.usuario_id=${user.id}
    ORDER BY a.nome,u.email LIMIT 500`;
 }
 async concederArea(user:UsuarioSessao, body:unknown) {
  const o=body as {usuarioId?:unknown;areaId?:unknown};
  if (!o || typeof o!=='object' || Array.isArray(o) || Object.keys(o).some(k=>!['usuarioId','areaId'].includes(k))) throw new BadRequestException('Campos inválidos');
  const usuarioId=idValido(o.usuarioId), areaId=idValido(o.areaId);
  return this.db.$transaction(async tx=>{
   const alvos=await tx.$queryRaw<Array<{id:number}>>`SELECT id FROM usuarios WHERE id=${usuarioId} AND ativo=TRUE AND papel='COORDENADOR' FOR SHARE`;
   const areas=await tx.$queryRaw<Array<{id:number}>>`SELECT id FROM areas_servico WHERE id=${areaId} AND ativo=TRUE FOR SHARE`;
   if (!alvos.length||!areas.length) throw new BadRequestException('Informe coordenador ativo e área existente');
   await tx.$executeRaw`INSERT INTO coordenacoes_areas(usuario_id,area_id,concedido_por_usuario_id)
     VALUES (${usuarioId},${areaId},${user.id}) ON CONFLICT (usuario_id,area_id) DO NOTHING`;
   await tx.$executeRaw`INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo)
     VALUES (${user.id},'coordenacoes_areas',${usuarioId},'EDITAR',${JSON.stringify({areaId,acao:'conceder'})}::jsonb)`;
   return {ok:true};
  });
 }
 async revogarArea(user:UsuarioSessao, usuarioIdRaw:unknown, areaIdRaw:unknown) {
  const usuarioId=idValido(usuarioIdRaw),areaId=idValido(areaIdRaw);
  return this.db.$transaction(async tx=>{
    const retirados=await tx.$queryRaw<Array<{usuario_id:number}>>`DELETE FROM coordenacoes_areas WHERE usuario_id=${usuarioId} AND area_id=${areaId} RETURNING usuario_id`;
    if (!retirados.length) throw new NotFoundException('Atribuição não encontrada');
    await tx.$executeRaw`INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo)
     VALUES (${user.id},'coordenacoes_areas',${usuarioId},'EXCLUIR',${JSON.stringify({areaId})}::jsonb)`;
    return {ok:true};
  });
 }
 async inscritosReciclagem(user:UsuarioSessao, raw:unknown) {
  const eventoId=idValido(raw);
  await this.autorizarEvento(user,eventoId);
  return this.db.$queryRaw<Array<{campista_id:number;nome:string;status_inscricao:string;presenca:string|null;area:string|null;segunda_area:string|null;ano_referencia:number|null}>>`
   SELECT c.id AS campista_id,p.nome,c.status_inscricao,pc.situacao AS presenca,
      a.nome AS area,a2.nome AS segunda_area,pr.ano_referencia
   FROM campistas c JOIN pessoas p ON p.id=c.pessoa_id JOIN eventos e ON e.id=c.evento_id
   JOIN tipos_evento t ON t.id=e.tipo_evento_id
   LEFT JOIN preferencias_reciclagem pr ON pr.campista_id=c.id
   LEFT JOIN areas_servico a ON a.id=pr.area_id
   LEFT JOIN areas_servico a2 ON a2.id=pr.segunda_area_id
   LEFT JOIN presencas_campistas pc ON pc.campista_id=c.id
   WHERE c.evento_id=${eventoId} AND lower(t.nome)='reciclagem'
   ORDER BY p.nome,c.id LIMIT 3000`;
 }
 private async autorizarEvento(user:UsuarioSessao, eventoId:number) {
  const permitido=await this.db.$queryRaw<Array<{id:number}>>`
    SELECT e.id FROM eventos e WHERE e.id=${eventoId} AND
    (${user.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
      SELECT 1 FROM coordenacoes_evento ce WHERE ce.evento_id=e.id AND ce.usuario_id=${user.id})) LIMIT 1`;
  if (!permitido.length) throw new ForbiddenException('Evento não autorizado');
 }
 async presencaReciclagem(user:UsuarioSessao, body:unknown) {
  const o=body as {campistaId?:unknown;situacao?:unknown};
  if (!o || typeof o!=='object' || Array.isArray(o)||Object.keys(o).some(k=>!['campistaId','situacao'].includes(k))) throw new BadRequestException('Campos inválidos');
  const campistaId=idValido(o.campistaId);
  const situacao=o.situacao;
  if (situacao!=='Compareceu'&&situacao!=='Faltou') throw new BadRequestException('Situação inválida');
  return this.db.$transaction(async tx=>{
    const inscricao=await tx.$queryRaw<Array<{evento_id:number;status:string;realizado:boolean}>>`
      SELECT e.id AS evento_id,e.status,(e.data_fim < (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS realizado
      FROM campistas c JOIN eventos e ON e.id=c.evento_id JOIN tipos_evento t ON t.id=e.tipo_evento_id
      WHERE c.id=${campistaId} AND lower(t.nome)='reciclagem' FOR UPDATE OF e`;
    if (!inscricao.length) throw new NotFoundException('Inscrição de reciclagem não encontrada');
    const ev=inscricao[0];
    const permitido=await tx.$queryRaw<Array<{id:number}>>`
       SELECT id FROM eventos WHERE id=${ev.evento_id} AND
       (${user.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
         SELECT 1 FROM coordenacoes_evento WHERE evento_id=${ev.evento_id} AND usuario_id=${user.id})) LIMIT 1`;
    if (!permitido.length) throw new ForbiddenException('Evento não autorizado');
    if (ev.status!=='Encerrado'||!ev.realizado) throw new ConflictException('Registre presença somente após encerrar a reciclagem');
    const ja=await tx.$queryRaw<Array<{campista_id:number}>>`SELECT campista_id FROM presencas_campistas WHERE campista_id=${campistaId}`;
    if (ja.length) throw new ConflictException('Presença já registrada. Correção exige procedimento auditado.');
    await tx.$executeRaw`INSERT INTO presencas_campistas(campista_id,situacao,confirmado_por_usuario_id)
       VALUES (${campistaId},${situacao},${user.id})`;
    await tx.$executeRaw`INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo)
       VALUES (${user.id},'presencas_campistas',${campistaId},'CRIAR',${JSON.stringify({situacao})}::jsonb)`;
    return {ok:true};
  });
 }
 async presencaCampista(user:UsuarioSessao, body:unknown) {
  const o=body as {campistaId?:unknown;situacao?:unknown};
  if (!o || typeof o!=='object' || Array.isArray(o)||Object.keys(o).some(k=>!['campistaId','situacao'].includes(k))) throw new BadRequestException('Campos inválidos');
  const campistaId=idValido(o.campistaId);
  const situacao=o.situacao;
  if (situacao!=='Compareceu'&&situacao!=='Faltou') throw new BadRequestException('Situação inválida');
  return this.db.$transaction(async tx=>{
    const inscricao=await tx.$queryRaw<Array<{evento_id:number;status:string;realizado:boolean}>>`
      SELECT e.id AS evento_id,e.status,(e.data_fim < (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS realizado
      FROM campistas c JOIN eventos e ON e.id=c.evento_id JOIN tipos_evento t ON t.id=e.tipo_evento_id
      WHERE c.id=${campistaId} FOR UPDATE OF e`;
    if (!inscricao.length) throw new NotFoundException('Inscrição de campista não encontrada');
    const ev=inscricao[0];
    const permitido=await tx.$queryRaw<Array<{id:number}>>`
       SELECT id FROM eventos WHERE id=${ev.evento_id} AND
       (${user.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
         SELECT 1 FROM coordenacoes_evento WHERE evento_id=${ev.evento_id} AND usuario_id=${user.id})) LIMIT 1`;
    if (!permitido.length) throw new ForbiddenException('Evento não autorizado');
    if (ev.status!=='Encerrado'||!ev.realizado) throw new ConflictException('Registre presença somente após encerrar o evento');
    const ja=await tx.$queryRaw<Array<{campista_id:number}>>`SELECT campista_id FROM presencas_campistas WHERE campista_id=${campistaId}`;
    if (ja.length) throw new ConflictException('Presença já registrada. Correção exige procedimento auditado.');
    await tx.$executeRaw`INSERT INTO presencas_campistas(campista_id,situacao,confirmado_por_usuario_id)
       VALUES (${campistaId},${situacao},${user.id})`;
    await tx.$executeRaw`INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo)
       VALUES (${user.id},'presencas_campistas',${campistaId},'CRIAR',${JSON.stringify({situacao})}::jsonb)`;
    return {ok:true};
  });
 }
 async relatorioPreferencias(user:UsuarioSessao) {
  // Coordenadores de área recebem exclusivamente pessoas da área atribuída,
  // coordenadores de evento veem somente os eventos aos quais pertencem.
  return this.db.$queryRaw<Array<{evento_id:number;evento:string;nome:string;area:string;segunda_area:string|null;ano_referencia:number;presenca:string|null}>>`
    SELECT e.id AS evento_id,e.nome AS evento,p.nome,a.nome AS area,a2.nome AS segunda_area,pr.ano_referencia,pc.situacao AS presenca
    FROM preferencias_reciclagem pr JOIN campistas c ON c.id=pr.campista_id
    JOIN pessoas p ON p.id=c.pessoa_id JOIN eventos e ON e.id=c.evento_id
    JOIN areas_servico a ON a.id=pr.area_id LEFT JOIN areas_servico a2 ON a2.id=pr.segunda_area_id
    LEFT JOIN presencas_campistas pc ON pc.campista_id=c.id
    WHERE ${user.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
      SELECT 1 FROM coordenacoes_evento ce WHERE ce.evento_id=e.id AND ce.usuario_id=${user.id}) OR EXISTS (
      SELECT 1 FROM coordenacoes_areas ca WHERE ca.usuario_id=${user.id} AND (ca.area_id=pr.area_id OR ca.area_id=pr.segunda_area_id))
    ORDER BY pr.ano_referencia DESC,e.data_inicio DESC,p.nome LIMIT 3000`;
 }
 async relatorioParticipacoes(user:UsuarioSessao) {
  return this.db.$queryRaw<Array<{evento_id:number;evento:string;nome:string;papel:string;equipe:string|null;resultado:string}>>`
    SELECT e.id AS evento_id,e.nome AS evento,p.nome,'Campista'::text AS papel,NULL::text AS equipe,
      COALESCE(pc.situacao,'Sem presença confirmada')::text AS resultado
    FROM campistas c JOIN eventos e ON e.id=c.evento_id JOIN pessoas p ON p.id=c.pessoa_id
    LEFT JOIN presencas_campistas pc ON pc.campista_id=c.id
    WHERE ${user.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
      SELECT 1 FROM coordenacoes_evento ce WHERE ce.evento_id=e.id AND ce.usuario_id=${user.id})
    UNION ALL
    SELECT e.id,e.nome,p.nome,'Servo'::text,es.equipe::text,COALESCE(ap.situacao,'Sem presença confirmada')::text
    FROM escalas es JOIN eventos e ON e.id=es.evento_id JOIN servos s ON s.id=es.servo_id
    JOIN pessoas p ON p.id=s.pessoa_id LEFT JOIN apontamentos_presenca ap ON ap.evento_id=es.evento_id AND ap.servo_id=es.servo_id
    WHERE ${user.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
      SELECT 1 FROM coordenacoes_evento ce WHERE ce.evento_id=e.id AND ce.usuario_id=${user.id})
    ORDER BY evento_id DESC,papel,nome LIMIT 3000`;
 }
}
