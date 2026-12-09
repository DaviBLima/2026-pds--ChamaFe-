import { Injectable, NotFoundException } from '@nestjs/common'; // CHAMAFE_RELATORIOS_28
import { PrismaService } from '../prisma.service';
import type { UsuarioSessao } from '../auth/auth.guard';

@Injectable()
export class RelatoriosService {
 constructor(private readonly db:PrismaService){}
 eventos(user:UsuarioSessao){
   return this.db.$queryRaw<Array<{evento_id:number;nome:string;data_inicio:Date;status:string;tipo_evento:string;inscritos:number;aprovados:number;espera:number;escalados:number;trabalharam:number;campistas_presentes:number}>>`
     SELECT e.id AS evento_id,e.nome,e.data_inicio,e.status,t.nome AS tipo_evento,
       (SELECT count(*)::int FROM campistas c WHERE c.evento_id=e.id) AS inscritos,
       (SELECT count(*)::int FROM campistas c WHERE c.evento_id=e.id AND c.status_inscricao='Aprovado') AS aprovados,
       (SELECT count(*)::int FROM campistas c WHERE c.evento_id=e.id AND c.status_inscricao='Lista de espera') AS espera,
       (SELECT count(*)::int FROM escalas s WHERE s.evento_id=e.id) AS escalados,
       (SELECT count(*)::int FROM apontamentos_presenca p WHERE p.evento_id=e.id AND p.situacao='Trabalhou') AS trabalharam,
       (SELECT count(*)::int FROM presencas_campistas pc JOIN campistas c ON c.id=pc.campista_id WHERE c.evento_id=e.id AND pc.situacao='Compareceu') AS campistas_presentes
     FROM eventos e JOIN tipos_evento t ON t.id=e.tipo_evento_id
     WHERE (${user.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
       SELECT 1 FROM coordenacoes_evento c WHERE c.evento_id=e.id AND c.usuario_id=${user.id}))
     ORDER BY e.data_inicio DESC,e.id DESC LIMIT 400`;
 }
 // Conferencia agregada: nao retorna nomes, CPF ou dados de saude.
 // Para um servo, um ou mais apontamentos contam como uma confirmacao;
 // duplicidades sao destacadas separadamente, nunca ocultadas.
 pendenciasPresenca(user:UsuarioSessao){
  return this.db.$queryRaw<Array<{
    evento_id:number;nome:string;data_fim:Date;escalados:number;
    registrados:number;pendentes:number;trabalharam:number;
    apontamentos_sem_escala:number;servos_com_apontamentos_duplicados:number;
  }>>`
    SELECT e.id AS evento_id,e.nome,e.data_fim,
      (SELECT count(DISTINCT es.servo_id)::int FROM escalas es WHERE es.evento_id=e.id) AS escalados,
      (SELECT count(DISTINCT es.servo_id)::int FROM escalas es
        WHERE es.evento_id=e.id AND EXISTS (
          SELECT 1 FROM apontamentos_presenca ap
          WHERE ap.evento_id=e.id AND ap.servo_id=es.servo_id
        )) AS registrados,
      (SELECT count(DISTINCT es.servo_id)::int FROM escalas es
        WHERE es.evento_id=e.id AND NOT EXISTS (
          SELECT 1 FROM apontamentos_presenca ap
          WHERE ap.evento_id=e.id AND ap.servo_id=es.servo_id
        )) AS pendentes,
      (SELECT count(DISTINCT es.servo_id)::int FROM escalas es
        WHERE es.evento_id=e.id AND EXISTS (
          SELECT 1 FROM apontamentos_presenca ap
          WHERE ap.evento_id=e.id AND ap.servo_id=es.servo_id
            AND ap.situacao='Trabalhou'
        )) AS trabalharam,
      (SELECT count(*)::int FROM apontamentos_presenca ap
        WHERE ap.evento_id=e.id AND NOT EXISTS (
          SELECT 1 FROM escalas es
          WHERE es.evento_id=e.id AND es.servo_id=ap.servo_id
        )) AS apontamentos_sem_escala,
      (SELECT count(*)::int FROM (
        SELECT ap.servo_id FROM apontamentos_presenca ap
        WHERE ap.evento_id=e.id
        GROUP BY ap.servo_id HAVING count(*)>1
      ) repetidos) AS servos_com_apontamentos_duplicados
    FROM eventos e
    WHERE e.status='Encerrado'
      AND e.data_fim <= (now() AT TIME ZONE 'America/Sao_Paulo')::date
      AND (${user.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
        SELECT 1 FROM coordenacoes_evento ce
        WHERE ce.evento_id=e.id AND ce.usuario_id=${user.id}
      ))
    ORDER BY e.data_fim DESC,e.id DESC LIMIT 250`;
 }

 // CHAMAFE_RELATORIOS_28: mostra somente nomes e situações de inscritos em eventos autorizados.
 async inscricoesEvento(usuario: UsuarioSessao, eventoId: number) {
  const acesso = await this.db.$queryRaw<Array<{ id: number }>>`
    SELECT e.id FROM eventos e WHERE e.id=${eventoId} AND (
      ${usuario.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
        SELECT 1 FROM coordenacoes_evento ce WHERE ce.evento_id=e.id AND ce.usuario_id=${usuario.id}
      )) LIMIT 1`;
  if (!acesso.length) throw new NotFoundException('Evento não encontrado ou não atribuído a esta conta');
  // A condição é repetida para manter o controle também durante a consulta principal.
  return this.db.$queryRaw<Array<{ id:number; nome:string; status_inscricao:string; criado_em:Date }>>`
    SELECT c.id,p.nome,c.status_inscricao,c.criado_em
    FROM campistas c JOIN pessoas p ON p.id=c.pessoa_id
    WHERE c.evento_id=${eventoId} AND EXISTS (
      SELECT 1 FROM eventos e WHERE e.id=c.evento_id AND (
        ${usuario.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
          SELECT 1 FROM coordenacoes_evento ce WHERE ce.evento_id=e.id AND ce.usuario_id=${usuario.id}
        )))
    ORDER BY c.criado_em DESC,c.id DESC LIMIT 500`;
 }
 async resumo(user:UsuarioSessao){
  const todos=await this.eventos(user);
  const totais={eventos:todos.length,inscritos:0,aprovados:0,espera:0,escalados:0,trabalharam:0};
  for(const e of todos){totais.inscritos+=e.inscritos;totais.aprovados+=e.aprovados;totais.espera+=e.espera;totais.escalados+=e.escalados;totais.trabalharam+=e.trabalharam;}
  return {totais,escopo:user.papel==='ADMIN_GERAL'?'todos_os_eventos':'eventos_atribuidos',observacao:'Limite de 400 eventos por consulta; totais desta resposta refletem somente os eventos retornados.'};
 }
}
