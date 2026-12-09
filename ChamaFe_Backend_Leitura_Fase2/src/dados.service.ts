import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import type { UsuarioSessao } from './auth/auth.guard';

type TipoEvento = { id: number; nome: string; ativo: boolean };
type Evento = { id: number; nome: string; tipo_evento: string; data_inicio: Date; data_fim: Date; status: string; limite_participantes: number };
type Apto = { servo_id: number; nome_servo: string; ultima_experiencia_em: Date | null; apto: boolean; total_experiencias: number };
type Ranking = { tipo_evento_id: number; tipo_evento: string; servo_id: number; nome_servo: string; experiencias: number; ultima_participacao: Date; posicao: number };
type Escala = { id: number; evento_id: number; evento_nome: string; servo_id: number; servo_nome: string; equipe: string };

@Injectable()
export class DadosService {
  constructor(private readonly db: PrismaService) {}
  async health() {
    const rows = await this.db.$queryRaw<{ versao: string }[]>`
      SELECT versao FROM versoes_banco ORDER BY aplicado_em DESC LIMIT 1
    `;
    return { status: 'ok', banco: 'conectado', versao: rows[0]?.versao ?? 'sem_migracao' };
  }
  tipos(): Promise<TipoEvento[]> {
    return this.db.$queryRaw<TipoEvento[]>`
      SELECT id, nome, ativo FROM tipos_evento ORDER BY nome ASC
    `;
  }
  eventos(limite: number, user: UsuarioSessao): Promise<Evento[]> {
    if (user.papel === 'COORDENADOR') return this.db.$queryRaw<Evento[]>`
      SELECT e.id,e.nome,t.nome AS tipo_evento,e.data_inicio,e.data_fim,e.status,e.limite_participantes
      FROM eventos e JOIN tipos_evento t ON t.id=e.tipo_evento_id
      JOIN coordenacoes_evento c ON c.evento_id=e.id
      WHERE c.usuario_id=${user.id}
      ORDER BY e.data_inicio DESC,e.id DESC LIMIT ${limite}
    `;
    if (user.papel === 'PESSOA') return this.db.$queryRaw<Evento[]>`
      SELECT e.id,e.nome,t.nome AS tipo_evento,e.data_inicio,e.data_fim,e.status,e.limite_participantes
      FROM eventos e JOIN tipos_evento t ON t.id=e.tipo_evento_id
      WHERE e.status='Inscrições abertas' AND e.data_fim>=CURRENT_DATE
      ORDER BY e.data_inicio, e.id LIMIT ${limite}
    `;
    return this.db.$queryRaw<Evento[]>`
      SELECT e.id,e.nome,t.nome AS tipo_evento,e.data_inicio,e.data_fim,e.status,e.limite_participantes
      FROM eventos e JOIN tipos_evento t ON t.id=e.tipo_evento_id
      ORDER BY e.data_inicio DESC,e.id DESC LIMIT ${limite}
    `;
  }
  aptidao(limite: number, user: UsuarioSessao): Promise<Apto[]> {
    if (user.papel === 'COORDENADOR') return this.db.$queryRaw<Apto[]>`
      SELECT a.servo_id,a.nome_servo,a.ultima_experiencia_em,a.apto,a.total_experiencias
      FROM vw_aptidao_servos a
      WHERE EXISTS (
        SELECT 1 FROM escalas es JOIN coordenacoes_evento c ON c.evento_id=es.evento_id
        WHERE es.servo_id=a.servo_id AND c.usuario_id=${user.id}
      ) ORDER BY a.nome_servo,a.servo_id LIMIT ${limite}
    `;
    return this.db.$queryRaw<Apto[]>`
      SELECT servo_id,nome_servo,ultima_experiencia_em,apto,total_experiencias
      FROM vw_aptidao_servos ORDER BY nome_servo,servo_id LIMIT ${limite}
    `;
  }
  ranking(tipoEventoId: number | null, limite: number, user: UsuarioSessao): Promise<Ranking[]> {
    if (user.papel === 'COORDENADOR') {
      // O ranking do coordenador usa apenas eventos a ele atribuídos.
      return this.db.$queryRaw<Ranking[]>`
        WITH resumo AS (
          SELECT te.id AS tipo_evento_id,te.nome AS tipo_evento,x.servo_id,p.nome AS nome_servo,
                 count(*)::int AS experiencias,max(e.data_fim) AS ultima_participacao
          FROM experiencias x JOIN eventos e ON e.id=x.evento_id
          JOIN tipos_evento te ON te.id=e.tipo_evento_id
          JOIN servos s ON s.id=x.servo_id JOIN pessoas p ON p.id=s.pessoa_id
          JOIN coordenacoes_evento c ON c.evento_id=e.id AND c.usuario_id=${user.id}
          WHERE (${tipoEventoId}::integer IS NULL OR te.id=${tipoEventoId}::integer)
          GROUP BY te.id,te.nome,x.servo_id,p.nome
        ) SELECT r.*,row_number() OVER (
          PARTITION BY tipo_evento_id ORDER BY experiencias DESC,ultima_participacao DESC,nome_servo,servo_id
        )::integer AS posicao
        FROM resumo r ORDER BY tipo_evento,posicao,servo_id LIMIT ${limite}
      `;
    }
    return this.db.$queryRaw<Ranking[]>`
      SELECT tipo_evento_id,tipo_evento,servo_id,nome_servo,experiencias,ultima_participacao,
             posicao::integer AS posicao FROM vw_ranking_experiencia
      WHERE (${tipoEventoId}::integer IS NULL OR tipo_evento_id=${tipoEventoId}::integer)
      ORDER BY tipo_evento,posicao,servo_id LIMIT ${limite}
    `;
  }
  async escalas(eventoId: number | null, limite: number, user: UsuarioSessao): Promise<Escala[]> {
    if (user.papel === 'COORDENADOR') {
      if (eventoId !== null) {
        const pode = await this.db.$queryRaw<Array<{ permitido: boolean }>>`
          SELECT EXISTS(SELECT 1 FROM coordenacoes_evento
            WHERE evento_id=${eventoId} AND usuario_id=${user.id}) AS permitido
        `;
        if (!pode[0]?.permitido) throw new ForbiddenException('Evento não atribuído a este coordenador');
      }
      return this.db.$queryRaw<Escala[]>`
        SELECT es.id,es.evento_id,ev.nome AS evento_nome,es.servo_id,p.nome AS servo_nome,es.equipe
        FROM escalas es JOIN eventos ev ON ev.id=es.evento_id
        JOIN servos s ON s.id=es.servo_id JOIN pessoas p ON p.id=s.pessoa_id
        JOIN coordenacoes_evento c ON c.evento_id=es.evento_id AND c.usuario_id=${user.id}
        WHERE (${eventoId}::integer IS NULL OR es.evento_id=${eventoId}::integer)
        ORDER BY ev.data_inicio DESC,es.equipe,p.nome LIMIT ${limite}
      `;
    }
    return this.db.$queryRaw<Escala[]>`
      SELECT es.id,es.evento_id,ev.nome AS evento_nome,es.servo_id,p.nome AS servo_nome,es.equipe
      FROM escalas es JOIN eventos ev ON ev.id=es.evento_id
      JOIN servos s ON s.id=es.servo_id JOIN pessoas p ON p.id=s.pessoa_id
      WHERE (${eventoId}::integer IS NULL OR es.evento_id=${eventoId}::integer)
      ORDER BY ev.data_inicio DESC,es.equipe,p.nome LIMIT ${limite}
    `;
  }
}
