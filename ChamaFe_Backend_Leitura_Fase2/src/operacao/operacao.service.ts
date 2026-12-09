import {
  BadRequestException, ConflictException, ForbiddenException, HttpException,
  Injectable, InternalServerErrorException, NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { UsuarioSessao } from '../auth/auth.guard';

type Evento = { id: number; nome: string; data_inicio: Date; data_fim: Date; status: string; tipo_evento: string;
  futuro?: boolean; finalizado?: boolean };
type Escala = { id: number; evento_id: number; servo_id: number; servo_nome: string; equipe: string; apto: boolean; total_experiencias: number };
type Autorizacao = { id: number; evento_id: number; servo_id: number; nome_servo: string; mentor_servo_id: number; nome_mentor: string; justificativa: string };
type Presenca = { id: number; evento_id: number; servo_id: number; nome_servo: string; situacao: string; observacao: string };

type Experiencia = { id: number; evento_id: number; servo_id: number; nome_servo: string; funcao: string; origem: string; confirmado_em: Date };

function corpo(v: unknown, campos: string[]): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new BadRequestException('Envie um objeto JSON');
  const o = v as Record<string, unknown>;
  if (Object.keys(o).length !== campos.length || Object.keys(o).some(k => !campos.includes(k)))
    throw new BadRequestException('Campos inválidos para a operação');
  return o;
}
function numero(v: unknown, campo: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 2147483647)
    throw new BadRequestException(`${campo} deve ser inteiro positivo`);
  return v;
}
function texto(v: unknown, campo: string, min: number, max: number): string {
  if (typeof v !== 'string' || v.trim().length < min || v.trim().length > max)
    throw new BadRequestException(`${campo}: tamanho permitido de ${min} a ${max} caracteres`);
  return v.trim();
}
function erroBanco(e: unknown): never {
  if (e instanceof HttpException) throw e;
  const v = e as { code?: string; meta?: { code?: string; message?: string }; cause?: { code?: string } };
  const codigos = [v?.code, v?.meta?.code, v?.cause?.code];
  const mensagem = String(v?.meta?.message ?? '');
  if (codigos.some(c => ['23505','P2002'].includes(c ?? '')) || /duplicate key/i.test(mensagem))
    throw new ConflictException('Registro duplicado. Verifique as escalas ou autorizações existentes.');
  if (codigos.some(c => ['23503','P2003'].includes(c ?? '')) || /foreign key/i.test(mensagem))
    throw new ConflictException('Operação impedida por vínculos do histórico.');
  if (/Servo já escalado para outro evento/i.test(mensagem)) throw new ConflictException('Servo já escalado em evento de datas sobrepostas.');
  if (/exige autorização e mentor|Mentor possui aprendiz|Remova a escala do aprendiz/i.test(mensagem))
    throw new ConflictException('Confira a autorização do aprendiz e a escala do mentor.');
  if (/Escala só pode ser alterada/i.test(mensagem)) throw new ConflictException('Evento já iniciado, cancelado ou encerrado.');
  throw new InternalServerErrorException('Falha no banco. Consulte o log do backend sem divulgar dados pessoais.');
}

@Injectable()
export class OperacaoService {
  constructor(private readonly db: PrismaService) {}

  private async acesso(eventoId: number, usuario: UsuarioSessao): Promise<Evento> {
    const rows = await this.db.$queryRaw<Evento[]>`
      SELECT e.id,e.nome,e.data_inicio,e.data_fim,e.status,e.tipo_evento_id,t.nome AS tipo_evento
      FROM eventos e JOIN tipos_evento t ON t.id=e.tipo_evento_id
      WHERE e.id=${eventoId} AND (
        ${usuario.papel === 'ADMIN_GERAL'}::boolean OR EXISTS (
          SELECT 1 FROM coordenacoes_evento ce WHERE ce.evento_id=e.id AND ce.usuario_id=${usuario.id}
        )
      ) LIMIT 1
    `;
    if (!rows.length) throw new ForbiddenException('Evento inexistente ou não autorizado para este usuário');
    return rows[0];
  }
  private async travaEvento(tx: { $queryRaw: PrismaService['$queryRaw'] }, eventoId: number, usuario: UsuarioSessao): Promise<Evento> {
    // O evento fica bloqueado para alterações durante a operação.
    const rows = await tx.$queryRaw<Evento[]>`
      SELECT e.id,e.nome,e.data_inicio,e.data_fim,e.status,e.tipo_evento_id,t.nome AS tipo_evento,
        (e.data_inicio > (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS futuro,
        (e.data_fim <= (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS finalizado
      FROM eventos e JOIN tipos_evento t ON t.id=e.tipo_evento_id
      WHERE e.id=${eventoId} FOR UPDATE OF e
    `;
    if (!rows.length) throw new NotFoundException('Evento inexistente');
    if (usuario.papel === 'COORDENADOR') {
      const coordenacoes = await tx.$queryRaw<Array<{ evento_id: number }>>`
        SELECT evento_id FROM coordenacoes_evento
        WHERE evento_id=${eventoId} AND usuario_id=${usuario.id} FOR SHARE
      `;
      if (!coordenacoes.length) throw new ForbiddenException('Evento não atribuído ao coordenador');
    }
    return rows[0];
  }
  private podeEscalar(e: Evento): void {
    if (['Cancelado','Encerrado','Em andamento'].includes(e.status) || !e.futuro)
      throw new ConflictException('Escala disponível somente antes do início do evento ativo');
  }
  private async auditar(tx: { $executeRaw: PrismaService['$executeRaw'] }, usuario: UsuarioSessao, entidade: string, entidadeId: number, acao: string, resumo: object) {
    await tx.$executeRaw`
      INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo)
      VALUES (${usuario.id},${entidade},${entidadeId},${acao},${JSON.stringify(resumo)}::jsonb)
    `;
  }

  eventos(user: UsuarioSessao): Promise<Evento[]> {
    return this.db.$queryRaw<Evento[]>`
      SELECT e.id,e.nome,e.data_inicio,e.data_fim,e.status,e.tipo_evento_id,t.nome AS tipo_evento
      FROM eventos e JOIN tipos_evento t ON t.id=e.tipo_evento_id
      WHERE (${user.papel === 'ADMIN_GERAL'}::boolean OR EXISTS (
        SELECT 1 FROM coordenacoes_evento ce WHERE ce.evento_id=e.id AND ce.usuario_id=${user.id}))
      ORDER BY e.data_inicio DESC,e.id DESC LIMIT 200
    `;
  }
  servos(busca: string) {
    return this.db.$queryRaw<Array<{id: number; nome: string; apto: boolean; total_experiencias: number}>>`
      SELECT s.id,p.nome,a.apto,a.total_experiencias
      FROM servos s JOIN pessoas p ON p.id=s.pessoa_id
      JOIN vw_aptidao_servos a ON a.servo_id=s.id
      WHERE (${busca}='' OR p.nome ILIKE '%' || ${busca} || '%')
      ORDER BY p.nome,s.id LIMIT 200
    `;
  }
  async escalas(eventoId: number, user: UsuarioSessao): Promise<Escala[]> {
    await this.acesso(eventoId,user);
    return this.db.$queryRaw<Escala[]>`
      SELECT es.id,es.evento_id,es.servo_id,p.nome AS servo_nome,es.equipe,a.apto,a.total_experiencias
      FROM escalas es JOIN servos s ON s.id=es.servo_id JOIN pessoas p ON p.id=s.pessoa_id
      JOIN vw_aptidao_servos a ON a.servo_id=s.id WHERE es.evento_id=${eventoId}
      ORDER BY es.equipe,p.nome,es.id LIMIT 500
    `;
  }
  async criarEscala(payload: unknown, user: UsuarioSessao) {
    const o = corpo(payload,['eventoId','servoId','equipe']);
    const eventoId = numero(o.eventoId,'eventoId');
    const servoId = numero(o.servoId,'servoId');
    const equipe = texto(o.equipe,'equipe',1,100);
    try {
      return await this.db.$transaction(async tx => {
        this.podeEscalar(await this.travaEvento(tx,eventoId,user));
        const rows = await tx.$queryRaw<Array<{id: number}>>`
          INSERT INTO escalas(evento_id,servo_id,equipe) VALUES (${eventoId},${servoId},${equipe}) RETURNING id
        `;
        await this.auditar(tx,user,'escalas',rows[0].id,'CRIAR',{eventoId,servoId,equipe});
        return { id: rows[0].id, eventoId, servoId, equipe };
      });
    } catch (e) { return erroBanco(e); }
  }
  async removerEscala(escalaId: number, user: UsuarioSessao) {
    try {
      return await this.db.$transaction(async tx => {
        const rows = await tx.$queryRaw<Array<{evento_id: number; servo_id: number}>>`
          SELECT evento_id,servo_id FROM escalas WHERE id=${escalaId}
        `;
        if (!rows.length) throw new NotFoundException('Escala inexistente');
        this.podeEscalar(await this.travaEvento(tx,rows[0].evento_id,user));
        const apagadas = await tx.$queryRaw<Array<{id: number}>>`DELETE FROM escalas WHERE id=${escalaId} RETURNING id`;
        if (!apagadas.length) throw new NotFoundException('Escala já removida');
        await this.auditar(tx,user,'escalas',escalaId,'EXCLUIR',rows[0]);
        return { ok: true };
      });
    } catch(e) { return erroBanco(e); }
  }
  async autorizacoes(eventoId: number, user: UsuarioSessao): Promise<Autorizacao[]> {
    await this.acesso(eventoId,user);
    return this.db.$queryRaw<Autorizacao[]>`
      SELECT ai.id,ai.evento_id,ai.servo_id,p.nome AS nome_servo,ai.mentor_servo_id,pm.nome AS nome_mentor,ai.justificativa
      FROM autorizacoes_iniciais ai
      JOIN servos s ON s.id=ai.servo_id JOIN pessoas p ON p.id=s.pessoa_id
      JOIN servos m ON m.id=ai.mentor_servo_id JOIN pessoas pm ON pm.id=m.pessoa_id
      WHERE ai.evento_id=${eventoId} ORDER BY p.nome,ai.id LIMIT 500
    `;
  }
  async autorizar(payload: unknown, user: UsuarioSessao) {
    const o = corpo(payload,['eventoId','servoId','mentorServoId','justificativa']);
    const eventoId=numero(o.eventoId,'eventoId');
    const servoId=numero(o.servoId,'servoId');
    const mentorServoId=numero(o.mentorServoId,'mentorServoId');
    const justificativa=texto(o.justificativa,'justificativa',10,500);
    if (servoId===mentorServoId) throw new BadRequestException('Aprendiz e mentor devem ser pessoas diferentes');
    try {
      return await this.db.$transaction(async tx => {
        this.podeEscalar(await this.travaEvento(tx,eventoId,user));
        const verificacao = await tx.$queryRaw<Array<{aprendiz_apto: boolean; mentor_apto: boolean; mentor_escalado: boolean}>>`
          SELECT a.apto AS aprendiz_apto,m.apto AS mentor_apto,
          EXISTS(SELECT 1 FROM escalas es WHERE es.evento_id=${eventoId} AND es.servo_id=${mentorServoId}) AS mentor_escalado
          FROM vw_aptidao_servos a CROSS JOIN vw_aptidao_servos m
          WHERE a.servo_id=${servoId} AND m.servo_id=${mentorServoId}
        `;
        const x = verificacao[0];
        if (!x) throw new NotFoundException('Aprendiz ou mentor não cadastrado');
        if (x.aprendiz_apto) throw new ConflictException('Servo já está apto; não precisa de autorização inicial');
        if (!x.mentor_apto || !x.mentor_escalado)
          throw new ConflictException('Mentor precisa estar apto e escalado neste evento');
        const rows = await tx.$queryRaw<Array<{id:number}>>`
          INSERT INTO autorizacoes_iniciais(evento_id,servo_id,mentor_servo_id,justificativa,autorizado_por_usuario_id)
          VALUES (${eventoId},${servoId},${mentorServoId},${justificativa},${user.id}) RETURNING id
        `;
        await this.auditar(tx,user,'autorizacoes_iniciais',rows[0].id,'CRIAR',{eventoId,servoId,mentorServoId});
        return { id: rows[0].id };
      });
    } catch(e) { return erroBanco(e); }
  }
  async removerAutorizacao(autorizacaoId: number, user: UsuarioSessao) {
    try {
      return await this.db.$transaction(async tx => {
        const rows = await tx.$queryRaw<Array<{evento_id:number;servo_id:number}>>`
          SELECT evento_id,servo_id FROM autorizacoes_iniciais WHERE id=${autorizacaoId}
        `;
        if (!rows.length) throw new NotFoundException('Autorização inexistente');
        this.podeEscalar(await this.travaEvento(tx,rows[0].evento_id,user));
        await tx.$executeRaw`DELETE FROM autorizacoes_iniciais WHERE id=${autorizacaoId}`;
        await this.auditar(tx,user,'autorizacoes_iniciais',autorizacaoId,'EXCLUIR',rows[0]);
        return { ok: true };
      });
    } catch(e) { return erroBanco(e); }
  }
  async presencas(eventoId: number, user: UsuarioSessao): Promise<Presenca[]> {
    await this.acesso(eventoId,user);
    return this.db.$queryRaw<Presenca[]>`
      SELECT ap.id,ap.evento_id,ap.servo_id,p.nome AS nome_servo,ap.situacao,ap.observacao
      FROM apontamentos_presenca ap JOIN servos s ON s.id=ap.servo_id JOIN pessoas p ON p.id=s.pessoa_id
      WHERE ap.evento_id=${eventoId} ORDER BY p.nome,ap.id LIMIT 500
    `;
  }
  /**
   * Registra presença sem presumir que a experiência foi criada.
   * Uma confirmação de trabalho só é aceita quando um gatilho do PostgreSQL
   * realmente produz UMA experiência válida nesta mesma transação.
   * Sem gatilho ou com histórico ambíguo, toda a operação é revertida.
   */
  async registrarPresenca(payload: unknown, user: UsuarioSessao) {
    const o=corpo(payload,['eventoId','servoId','situacao','observacao']);
    const eventoId=numero(o.eventoId,'eventoId');
    const servoId=numero(o.servoId,'servoId');
    const situacao=texto(o.situacao,'situacao',5,32);
    const observacao=typeof o.observacao === 'string' && o.observacao.length<=500 ? o.observacao.trim() : null;
    if (!['Trabalhou','Faltou','Cancelou participação'].includes(situacao) || observacao===null)
      throw new BadRequestException('Situação ou observação inválida');
    try {
      return await this.db.$transaction(async tx => {
        const evento=await this.travaEvento(tx,eventoId,user);
        // O bloqueio do evento serializa inscrições de presença feitas por esta API.
        if (evento.status!=='Encerrado' || !evento.finalizado)
          throw new ConflictException('Confirmação de presença exige evento encerrado e já realizado');

        const apontamentos=await tx.$queryRaw<Array<{id:number}>>`
          SELECT id FROM apontamentos_presenca
          WHERE evento_id=${eventoId} AND servo_id=${servoId}
          ORDER BY id FOR UPDATE
        `;
        if (apontamentos.length)
          throw new ConflictException('Este servo já possui presença neste evento. Use a correção auditada.');

        const escalas=await tx.$queryRaw<Array<{id:number}>>`
          SELECT id FROM escalas WHERE evento_id=${eventoId} AND servo_id=${servoId}
          ORDER BY id LIMIT 2 FOR SHARE
        `;
        if (escalas.length !== 1)
          throw new ConflictException('Registro exige exatamente uma escala válida neste evento');

        const historicoAntes=await tx.$queryRaw<Array<{quantidade:number; resumo:string}>>`
          SELECT COUNT(*)::integer AS quantidade,
            md5(COALESCE(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) AS resumo
          FROM experiencias x WHERE evento_id=${eventoId} AND servo_id=${servoId}
        `;
        if (situacao === 'Trabalhou' && historicoAntes[0].quantidade !== 0)
          throw new ConflictException('Já existe experiência neste evento; concilie o histórico antes de confirmar trabalho');

        const rows=await tx.$queryRaw<Array<{id:number}>>`
          INSERT INTO apontamentos_presenca(evento_id,servo_id,situacao,observacao,registrado_por_usuario_id)
          VALUES (${eventoId},${servoId},${situacao},${observacao},${user.id}) RETURNING id
        `;
        const historicoDepois=await tx.$queryRaw<Array<{quantidade:number; resumo:string}>>`
          SELECT COUNT(*)::integer AS quantidade,
            md5(COALESCE(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) AS resumo
          FROM experiencias x WHERE evento_id=${eventoId} AND servo_id=${servoId}
        `;
        if (situacao === 'Trabalhou') {
          // Não inventa uma experiência: exige efeito real do banco.
          if (historicoDepois[0].quantidade !== 1)
            throw new ConflictException('O banco não gerou exatamente uma experiência; presença revertida. Revise os gatilhos.');
          const geradas=await tx.$queryRaw<Array<{id:number;origem:string;funcao:string}>>`
            SELECT id, origem::text AS origem, funcao FROM experiencias
            WHERE evento_id=${eventoId} AND servo_id=${servoId} FOR UPDATE
          `;
          if (geradas.length !== 1 || !geradas[0].origem?.trim() || !geradas[0].funcao?.trim())
            throw new ConflictException('Experiência gerada sem origem ou função válida; presença revertida');
        } else if (historicoAntes[0].quantidade !== historicoDepois[0].quantidade ||
                   historicoAntes[0].resumo !== historicoDepois[0].resumo) {
          throw new ConflictException('Gatilho alteraria experiências mesmo sem confirmação de trabalho; registro revertido');
        }

        await this.auditar(tx,user,'apontamentos_presenca',rows[0].id,'CRIAR',{
          eventoId,servoId,situacao,experienciaVerificada:situacao==='Trabalhou'
        });
        return { id:rows[0].id, situacao, experienciaGerada:situacao==='Trabalhou' };
      }, { isolationLevel: 'RepeatableRead' });
    } catch(e) { return erroBanco(e); }
  }

/** Corrige apontamentos sem criar, revogar ou reclassificar experiências.
 * A troca de/para "Trabalhou" só pode existir após protocolo próprio de reconciliação.
 */
async corrigirPresenca(apontamentoId: number, payload: unknown, user: UsuarioSessao) {
  const o = corpo(payload, ['situacaoAnterior', 'observacaoAnterior', 'situacao', 'observacao', 'justificativa']);
  const situacaoAnterior = texto(o.situacaoAnterior, 'situacaoAnterior', 5, 32);
  const situacao = texto(o.situacao, 'situacao', 5, 32);
  const permitidos = ['Trabalhou', 'Faltou', 'Cancelou participação'];
  if (!permitidos.includes(situacaoAnterior) || !permitidos.includes(situacao))
    throw new BadRequestException('Situação de presença inválida');
  if (typeof o.observacao !== 'string' || o.observacao.length > 500 ||
      typeof o.observacaoAnterior !== 'string' || o.observacaoAnterior.length > 500)
    throw new BadRequestException('Observação inválida (máximo 500 caracteres)');
  const observacao = o.observacao.trim();
  const observacaoAnterior = o.observacaoAnterior.trim();
  const justificativa = texto(o.justificativa, 'justificativa', 10, 300);
  try {
    return await this.db.$transaction(async tx => {
      const localizacao = await tx.$queryRaw<Array<{ evento_id: number }>>`
        SELECT evento_id FROM apontamentos_presenca WHERE id=${apontamentoId}
      `;
      if (!localizacao.length) throw new NotFoundException('Apontamento de presença inexistente');
      const eventoId = localizacao[0].evento_id;
      // Trava e autorização do evento antecedem a trava do apontamento.
      await this.travaEvento(tx, eventoId, user);
      const valido = await tx.$queryRaw<Array<{ permitido: boolean }>>`
        SELECT (status='Encerrado' AND data_fim <= (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS permitido
        FROM eventos WHERE id=${eventoId}
      `;
      if (!valido[0]?.permitido)
        throw new ConflictException('Somente eventos encerrados e já realizados permitem correção');
      const registros = await tx.$queryRaw<Array<{ evento_id: number; servo_id: number; situacao: string; observacao: string }>>`
        SELECT evento_id, servo_id, situacao, COALESCE(observacao,'') AS observacao
        FROM apontamentos_presenca WHERE id=${apontamentoId} FOR UPDATE
      `;
      const atual = registros[0];
      if (!atual || atual.evento_id !== eventoId)
        throw new ConflictException('Apontamento alterado por outra operação; atualize a página');
      if (atual.situacao !== situacaoAnterior || atual.observacao.trim() !== observacaoAnterior)
        throw new ConflictException('Presença já modificada; atualize a página antes de corrigir');
      if (atual.situacao === situacao && atual.observacao.trim() === observacao)
        throw new ConflictException('Nenhuma informação foi alterada');
      const historicoAntes = await tx.$queryRaw<Array<{ quantidade: number; resumo: string }>>`
        SELECT COUNT(*)::integer AS quantidade,
          md5(COALESCE(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) AS resumo
        FROM experiencias x WHERE evento_id=${eventoId} AND servo_id=${atual.servo_id}
      `;
      // A reversão de "Trabalhou" continua bloqueada: não sabemos ainda
      // distinguir com segurança experiências automáticas das importadas/manuais.
      if (atual.situacao === 'Trabalhou' && situacao !== 'Trabalhou')
        throw new ConflictException('Remover uma confirmação de trabalho exige validar a origem da experiência; operação bloqueada');
      const confirmandoTrabalho = atual.situacao !== 'Trabalhou' && situacao === 'Trabalhou';
      if (atual.situacao !== situacao && historicoAntes[0].quantidade > 0)
        throw new ConflictException('Já existe experiência vinculada ao servo neste evento; mudança de situação bloqueada');
      if (confirmandoTrabalho) {
        // A correção não pode gerar uma segunda experiência em um evento com
        // apontamentos repetidos ou sem escala do servo.
        const apontamentos = await tx.$queryRaw<Array<{ id: number }>>`
          SELECT id FROM apontamentos_presenca
          WHERE evento_id=${eventoId} AND servo_id=${atual.servo_id}
          ORDER BY id FOR UPDATE
        `;
        if (apontamentos.length !== 1 || apontamentos[0].id !== apontamentoId)
          throw new ConflictException('Há apontamentos duplicados ou divergentes neste evento; revisão manual obrigatória');
        const escalado = await tx.$queryRaw<Array<{ id: number }>>`
          SELECT id FROM escalas
          WHERE evento_id=${eventoId} AND servo_id=${atual.servo_id}
          ORDER BY id LIMIT 2 FOR SHARE
        `;
        if (escalado.length !== 1)
          throw new ConflictException('Confirmação de trabalho exige exatamente uma escala válida');
      }
      await tx.$executeRaw`
        UPDATE apontamentos_presenca SET situacao=${situacao}, observacao=${observacao}
        WHERE id=${apontamentoId}
      `;
      const historicoDepois = await tx.$queryRaw<Array<{ quantidade: number; resumo: string }>>`
        SELECT COUNT(*)::integer AS quantidade,
          md5(COALESCE(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) AS resumo
        FROM experiencias x WHERE evento_id=${eventoId} AND servo_id=${atual.servo_id}
      `;
      if (confirmandoTrabalho) {
        // Nenhuma experiência é criada pelo serviço. Aceita a correção apenas
        // quando o gatilho do próprio banco GERAR exatamente uma experiência
        // consistente. Caso não haja gatilho de UPDATE, a transação é revertida.
        if (historicoAntes[0].quantidade !== 0 || historicoDepois[0].quantidade !== 1)
          throw new ConflictException('O PostgreSQL não gerou exatamente uma experiência; correção revertida. Verifique os gatilhos de presença.');
        const geradas = await tx.$queryRaw<Array<{ id: number; origem: string; funcao: string }>>`
          SELECT id, origem::text AS origem, funcao
          FROM experiencias WHERE evento_id=${eventoId} AND servo_id=${atual.servo_id}
          FOR UPDATE
        `;
        if (geradas.length !== 1 || !geradas[0].origem?.trim() || !geradas[0].funcao?.trim())
          throw new ConflictException('A experiência gerada não possui origem e função válidas; correção revertida');
      } else if (historicoAntes[0].resumo !== historicoDepois[0].resumo ||
                 historicoAntes[0].quantidade !== historicoDepois[0].quantidade) {
        throw new ConflictException('O banco alteraria experiências nesta correção; mudança revertida integralmente');
      }
      await this.auditar(tx, user, 'apontamentos_presenca', apontamentoId, 'EDITAR', {
        eventoId, servoId: atual.servo_id,
        situacaoAntes: atual.situacao, situacaoDepois: situacao,
        observacaoAlterada: atual.observacao.trim() !== observacao,
        experienciaGerada: confirmandoTrabalho,
        justificativa,
      });
      return { id: apontamentoId, situacao, corrigido: true, experienciaAlterada: confirmandoTrabalho };
    });
  } catch (e) { return erroBanco(e); }
}

  /** Visão de reconciliação somente leitura. Não julga a origem de uma
   * experiência nem altera aptidão, apontamentos ou histórico.
   * Limitada explicitamente: não tratar uma amostra como validação total.
   */
  async conciliacao(eventoId: number, user: UsuarioSessao) {
    await this.acesso(eventoId, user);
    const linhas = await this.db.$queryRaw<Array<{
      servo_id: number; servo_nome: string; escalas: number; apontamentos: number;
      trabalhou: number; experiencias: number; origens: string;
    }>>`
      WITH es AS (
        SELECT servo_id, COUNT(*)::integer AS total
        FROM escalas WHERE evento_id=${eventoId} GROUP BY servo_id
      ), ap AS (
        SELECT servo_id, COUNT(*)::integer AS total,
               COUNT(*) FILTER (WHERE situacao='Trabalhou')::integer AS trabalhou
        FROM apontamentos_presenca WHERE evento_id=${eventoId} GROUP BY servo_id
      ), xp AS (
        SELECT servo_id, COUNT(*)::integer AS total,
               COALESCE(string_agg(DISTINCT origem::text, ', ' ORDER BY origem::text), '') AS origens
        FROM experiencias WHERE evento_id=${eventoId} GROUP BY servo_id
      ), ids AS (
        SELECT servo_id FROM es UNION SELECT servo_id FROM ap UNION SELECT servo_id FROM xp
      )
      SELECT s.id AS servo_id, p.nome AS servo_nome,
             COALESCE(es.total,0)::integer AS escalas,
             COALESCE(ap.total,0)::integer AS apontamentos,
             COALESCE(ap.trabalhou,0)::integer AS trabalhou,
             COALESCE(xp.total,0)::integer AS experiencias,
             COALESCE(xp.origens,'') AS origens
      FROM ids JOIN servos s ON s.id=ids.servo_id
      JOIN pessoas p ON p.id=s.pessoa_id
      LEFT JOIN es ON es.servo_id=ids.servo_id
      LEFT JOIN ap ON ap.servo_id=ids.servo_id
      LEFT JOIN xp ON xp.servo_id=ids.servo_id
      ORDER BY p.nome,s.id LIMIT 501
    `;
    return {
      eventoId, limite: 500, parcial: linhas.length > 500,
      linhas: linhas.slice(0, 500),
      observacao: 'Alertas são indícios para revisão humana. Experiências manuais ou importadas podem ser legítimas; não há correção automática.',
    };
  }
  async experiencias(eventoId: number, user: UsuarioSessao): Promise<Experiencia[]> {
    await this.acesso(eventoId,user);
    return this.db.$queryRaw<Experiencia[]>`
      SELECT x.id,x.evento_id,x.servo_id,p.nome AS nome_servo,x.funcao,x.origem,x.confirmado_em
      FROM experiencias x JOIN servos s ON s.id=x.servo_id JOIN pessoas p ON p.id=s.pessoa_id
      WHERE x.evento_id=${eventoId} ORDER BY p.nome,x.id LIMIT 500
    `;
  }
}

