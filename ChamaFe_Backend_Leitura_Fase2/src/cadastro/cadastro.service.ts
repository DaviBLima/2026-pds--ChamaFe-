import {
  BadRequestException, ConflictException, Injectable, InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';

type CampoPessoa = { nome: string; email: string | null; telefone: string | null; cpf: string | null; data_nascimento: Date | null };
type Pessoa = CampoPessoa & { id: number };
type Evento = { id: number; nome: string; tipo_evento_id: number; tipo_evento: string; data_inicio: Date; data_fim: Date; status: string; limite_participantes: number };
const SITUACOES = ['Planejamento', 'Inscrições abertas', 'Em andamento', 'Encerrado', 'Cancelado'] as const;

function objeto(v: unknown): Record<string, unknown> {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new BadRequestException('Envie um objeto JSON válido');
  return v as Record<string, unknown>;
}
function texto(v: unknown, campo: string, minimo: number, maximo: number): string {
  if (typeof v !== 'string') throw new BadRequestException(`${campo} deve ser texto`);
  const s = v.trim();
  if (s.length < minimo || s.length > maximo) throw new BadRequestException(`${campo}: entre ${minimo} e ${maximo} caracteres`);
  return s;
}
function opcional(v: unknown, campo: string, maximo: number): string | null {
  if (v === null || v === '') return null;
  return texto(v, campo, 1, maximo);
}
function inteiro(v: unknown, campo: string, minimo = 1, maximo = 1000000): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < minimo || v > maximo) {
    throw new BadRequestException(`${campo}: valor inválido`);
  }
  return v;
}
function data(v: unknown, campo: string, permiteNulo = false): string | null {
  if (v === null && permiteNulo) return null;
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new BadRequestException(`${campo}: use AAAA-MM-DD`);
  const d = new Date(`${v}T00:00:00.000Z`);
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== v || v < '1900-01-01' || v > '2100-12-31') {
    throw new BadRequestException(`${campo}: data inválida`);
  }
  return v;
}
function cpfValido(v: unknown): string | null {
  if (v === null || v === '') return null;
  if (typeof v !== 'string') throw new BadRequestException('CPF inválido');
  const n = v.replace(/[.\-\s]/g, '');
  if (!/^\d{11}$/.test(n) || /^(\d)\1{10}$/.test(n)) throw new BadRequestException('CPF inválido');
  for (let tamanho = 9; tamanho <= 10; tamanho++) {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(n[i]) * (tamanho + 1 - i);
    const digito = (soma * 10) % 11 % 10;
    if (digito !== Number(n[tamanho])) throw new BadRequestException('CPF inválido');
  }
  return n;
}
function validarPessoa(v: unknown, anterior?: CampoPessoa): { nome: string; email: string | null; telefone: string | null; cpf: string | null; nascimento: string | null; alterados: string[] } {
  const x = objeto(v);
  const permitidos = ['nome', 'email', 'telefone', 'cpf', 'dataNascimento'];
  if (!Object.keys(x).length || Object.keys(x).some(k => !permitidos.includes(k))) throw new BadRequestException('Campos não autorizados ou vazios');
  const nome = 'nome' in x ? texto(x.nome, 'Nome', 2, 160) : anterior?.nome;
  if (!nome) throw new BadRequestException('Informe o nome');
  const email = 'email' in x ? opcional(x.email, 'E-mail', 254)?.toLowerCase() ?? null : anterior?.email ?? null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('E-mail inválido');
  const telefone = 'telefone' in x ? opcional(x.telefone, 'Telefone', 30) : anterior?.telefone ?? null;
  const cpf = 'cpf' in x ? cpfValido(x.cpf) : anterior?.cpf ?? null;
  const nascimento = 'dataNascimento' in x ? data(x.dataNascimento, 'Data de nascimento', true) : (anterior?.data_nascimento ? new Date(anterior.data_nascimento).toISOString().slice(0, 10) : null);
  if (nascimento && nascimento > new Date().toISOString().slice(0, 10)) throw new BadRequestException('Nascimento no futuro');
  return { nome, email, telefone, cpf, nascimento, alterados: Object.keys(x) };
}
function hojeBrasilia(): string {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const valor = (tipo: string) => partes.find(p => p.type === tipo)?.value ?? '';
  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}

function validarEvento(v: unknown, anterior?: Evento) {
  const x = objeto(v);
  const permitidos = ['nome', 'tipoEventoId', 'dataInicio', 'dataFim', 'status', 'limiteParticipantes'];
  if (!Object.keys(x).length || Object.keys(x).some(k => !permitidos.includes(k))) throw new BadRequestException('Campos não autorizados ou vazios');
  const nome = 'nome' in x ? texto(x.nome, 'Nome', 2, 180) : anterior?.nome;
  const tipo = 'tipoEventoId' in x ? inteiro(x.tipoEventoId, 'Categoria') : anterior?.tipo_evento_id;
  const inicio = 'dataInicio' in x ? data(x.dataInicio, 'Data inicial') : (anterior?.data_inicio ? new Date(anterior.data_inicio).toISOString().slice(0, 10) : null);
  const fim = 'dataFim' in x ? data(x.dataFim, 'Data final') : (anterior?.data_fim ? new Date(anterior.data_fim).toISOString().slice(0, 10) : null);
  const situacao = 'status' in x ? x.status : anterior?.status ?? 'Planejamento';
  const limite = 'limiteParticipantes' in x ? inteiro(x.limiteParticipantes, 'Limite', 0, 1000000) : anterior?.limite_participantes ?? 0;
  if (!nome || !tipo || !inicio || !fim) throw new BadRequestException('Preencha os campos obrigatórios');
  if (inicio > fim) throw new BadRequestException('Data final anterior à inicial');
  if (!SITUACOES.some(s => s === situacao)) throw new BadRequestException('Situação inválida');
  if (situacao === 'Inscrições abertas' && inicio < hojeBrasilia()) {
    throw new BadRequestException('Não é possível manter inscrições abertas em um evento com data inicial passada. Atualize a data ou altere a situação.');
  }
  return { nome, tipo, inicio, fim, situacao: situacao as string, limite, alterados: Object.keys(x) };
}

// O banco possui FKs restritivas. Não fazemos exclusões em cascata.
function erroBanco(e: unknown): never {
  const codigos: string[] = [];
  const v = e as { code?: string; meta?: { code?: string; message?: string }; cause?: { code?: string } };
  if (v?.code) codigos.push(v.code);
  if (v?.meta?.code) codigos.push(v.meta.code);
  if (v?.cause?.code) codigos.push(v.cause.code);
  const m = String(v?.meta?.message ?? '');
  const detalheInterno = `${m} ${String((v as { message?: string })?.message ?? '')}`;
  if (detalheInterno.includes('CHAMAFE_ESCALA_CONFLITO_REATIVACAO'))
    throw new ConflictException('Reativação impedida: há servo escalado em outro evento de datas sobrepostas.');
  if (codigos.includes('23505') || codigos.includes('P2002') || /duplicate key|unique constraint/i.test(m)) throw new ConflictException('Cadastro duplicado: verifique CPF, e-mail ou nome/data do evento');
  if (codigos.includes('23503') || codigos.includes('P2003') || /foreign key/i.test(m)) throw new ConflictException('Registro possui vínculos ou referência inexistente');
  if (codigos.includes('23514') || /check constraint/i.test(m)) throw new BadRequestException('Dados violam uma regra do cadastro');
  if (e instanceof BadRequestException || e instanceof NotFoundException || e instanceof ConflictException) throw e;
  console.error('[ChamaFé] Erro de gravação:', {
    tipo: e instanceof Error ? e.name : typeof e,
    codigoPrisma: v?.code ?? null,
    codigoPostgres: v?.meta?.code ?? v?.cause?.code ?? null,
}); 
 // Não expor CPF, SQL ou estrutura interna em respostas HTTP.
  throw new InternalServerErrorException('Falha ao registrar os dados. Consulte os logs do servidor.');
}

@Injectable()
export class CadastroService {
  constructor(private readonly db: PrismaService) {}

  async resumo() {
    const linhas = await this.db.$queryRaw<Array<{
      pessoas: number; eventos: number; eventos_em_aberto: number; servos: number;
      campistas: number; escalas: number; celulas: number; materiais: number;
      usuarios_ativos: number;
    }>>`
      SELECT
        (SELECT count(*)::int FROM pessoas) AS pessoas,
        (SELECT count(*)::int FROM eventos) AS eventos,
        (SELECT count(*)::int FROM eventos WHERE status NOT IN ('Encerrado', 'Cancelado')) AS eventos_em_aberto,
        (SELECT count(*)::int FROM servos) AS servos,
        (SELECT count(*)::int FROM campistas) AS campistas,
        (SELECT count(*)::int FROM escalas) AS escalas,
        (SELECT count(*)::int FROM celulas) AS celulas,
        (SELECT count(*)::int FROM materiais) AS materiais,
        (SELECT count(*)::int FROM usuarios WHERE ativo = TRUE) AS usuarios_ativos
    `;
    return linhas[0];
  }

  async listarPessoas(busca: string, limite: number) {
    return this.db.$queryRaw<Array<{ id: number; nome: string; email: string | null; telefone: string | null; data_nascimento: Date | null; servo_id: number | null }>>`
      SELECT p.id,p.nome,p.email,p.telefone,p.data_nascimento,s.id AS servo_id
      FROM pessoas p LEFT JOIN servos s ON s.pessoa_id=p.id
      WHERE (${busca}='' OR p.nome ILIKE '%' || ${busca} || '%' OR p.email ILIKE '%' || ${busca} || '%')
      ORDER BY p.nome,p.id LIMIT ${limite}
    `;
  }
  async detalharPessoa(id: number) {
    const linhas = await this.db.$queryRaw<Pessoa[]>`SELECT id,nome,email,telefone,cpf,data_nascimento FROM pessoas WHERE id=${id}`;
    if (!linhas.length) throw new NotFoundException('Pessoa não encontrada');
    return linhas[0];
  }
  async criarPessoa(body: unknown, usuarioId: number) {
    const p = validarPessoa(body);
    try {
      return await this.db.$transaction(async tx => {
        const rows = await tx.$queryRaw<Array<{ id: number; nome: string }>>`
          INSERT INTO pessoas(nome,email,telefone,cpf,data_nascimento)
          VALUES (${p.nome},${p.email},${p.telefone},${p.cpf},${p.nascimento}::date)
          RETURNING id,nome
        `;
        await tx.$executeRaw`
          INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo)
          VALUES (${usuarioId},'pessoas',${rows[0].id},'CRIAR',${JSON.stringify({ campos: p.alterados })}::jsonb)
        `;
        return rows[0];
      });
    } catch (e) { return erroBanco(e); }
  }
  async editarPessoa(id: number, body: unknown, usuarioId: number) {
    try {
      return await this.db.$transaction(async tx => {
        const atual = await tx.$queryRaw<CampoPessoa[]>`
          SELECT nome,email,telefone,cpf,data_nascimento FROM pessoas WHERE id=${id} FOR UPDATE
        `;
        if (!atual.length) throw new NotFoundException('Pessoa não encontrada');
        const p = validarPessoa(body, atual[0]);
        const rows = await tx.$queryRaw<Array<{ id: number; nome: string }>>`
          UPDATE pessoas SET nome=${p.nome},email=${p.email},telefone=${p.telefone},cpf=${p.cpf},
            data_nascimento=${p.nascimento}::date,atualizado_em=now()
          WHERE id=${id} RETURNING id,nome
        `;
        await tx.$executeRaw`
          INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo)
          VALUES (${usuarioId},'pessoas',${id},'EDITAR',${JSON.stringify({ campos: p.alterados })}::jsonb)
        `;
        return rows[0];
      });
    } catch (e) { return erroBanco(e); }
  }
  async excluirPessoa(id: number, usuarioId: number) {
    try {
      return await this.db.$transaction(async tx => {
        const rows = await tx.$queryRaw<Array<{ id: number }>>`DELETE FROM pessoas WHERE id=${id} RETURNING id`;
        if (!rows.length) throw new NotFoundException('Pessoa não encontrada');
        await tx.$executeRaw`INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo) VALUES (${usuarioId},'pessoas',${id},'EXCLUIR','{}'::jsonb)`;
        return { ok: true };
      });
    } catch (e) { return erroBanco(e); }
  }
  async listarEventos(limite: number) {
    return this.db.$queryRaw<Evento[]>`
      SELECT e.id,e.nome,e.tipo_evento_id,t.nome AS tipo_evento,e.data_inicio,e.data_fim,e.status,e.limite_participantes
      FROM eventos e JOIN tipos_evento t ON t.id=e.tipo_evento_id
      ORDER BY e.data_inicio DESC,e.id DESC LIMIT ${limite}
    `;
  }
  async criarEvento(body: unknown, usuarioId: number) {
    const e = validarEvento(body);
    try {
      return await this.db.$transaction(async tx => {
        const rows = await tx.$queryRaw<Array<{ id: number; nome: string }>>`
          INSERT INTO eventos(nome,tipo_evento_id,data_inicio,data_fim,status,limite_participantes)
          VALUES (${e.nome},${e.tipo},${e.inicio}::date,${e.fim}::date,${e.situacao},${e.limite})
          RETURNING id,nome
        `;
        await tx.$executeRaw`INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo) VALUES (${usuarioId},'eventos',${rows[0].id},'CRIAR',${JSON.stringify({ campos: e.alterados })}::jsonb)`;
        return rows[0];
      });
    } catch (err) { return erroBanco(err); }
  }
  async editarEvento(id: number, body: unknown, usuarioId: number) {
    try {
      return await this.db.$transaction(async tx => {
        const atual = await tx.$queryRaw<Evento[]>`
          SELECT e.id,e.nome,e.tipo_evento_id,t.nome AS tipo_evento,e.data_inicio,e.data_fim,e.status,e.limite_participantes
          FROM eventos e JOIN tipos_evento t ON t.id=e.tipo_evento_id WHERE e.id=${id} FOR UPDATE OF e
        `;
        if (!atual.length) throw new NotFoundException('Evento não encontrado');
        const e = validarEvento(body, atual[0]);
        const rows = await tx.$queryRaw<Array<{ id: number; nome: string }>>`
          UPDATE eventos SET nome=${e.nome},tipo_evento_id=${e.tipo},data_inicio=${e.inicio}::date,
            data_fim=${e.fim}::date,status=${e.situacao},limite_participantes=${e.limite},atualizado_em=now()
          WHERE id=${id} RETURNING id,nome
        `;
        await tx.$executeRaw`INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo) VALUES (${usuarioId},'eventos',${id},'EDITAR',${JSON.stringify({ campos: e.alterados })}::jsonb)`;
        return rows[0];
      });
    } catch (err) { return erroBanco(err); }
  }
  async excluirEvento(id: number, usuarioId: number) {
    try {
      return await this.db.$transaction(async tx => {
        // coordenacoes_evento possui ON DELETE CASCADE; evitar apagar atribuições silenciosamente.
        const vinculos = await tx.$queryRaw<Array<{ vinculado: boolean }>>`
          SELECT EXISTS(SELECT 1 FROM coordenacoes_evento WHERE evento_id=${id}) AS vinculado
        `;
        if (vinculos[0]?.vinculado) throw new ConflictException('Remova primeiro as atribuições de coordenação por processo administrativo');
        const rows = await tx.$queryRaw<Array<{ id: number }>>`DELETE FROM eventos WHERE id=${id} RETURNING id`;
        if (!rows.length) throw new NotFoundException('Evento não encontrado');
        await tx.$executeRaw`INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo) VALUES (${usuarioId},'eventos',${id},'EXCLUIR','{}'::jsonb)`;
        return { ok: true };
      });
    } catch (e) { return erroBanco(e); }
  }
  listarServos(limite: number) {
    return this.db.$queryRaw<Array<{ id: number; pessoa_id: number; nome: string; email: string | null; apto: boolean; total_experiencias: number }>>`
      SELECT s.id,s.pessoa_id,p.nome,p.email,a.apto,a.total_experiencias
      FROM servos s JOIN pessoas p ON p.id=s.pessoa_id
      JOIN vw_aptidao_servos a ON a.servo_id=s.id
      ORDER BY p.nome,s.id LIMIT ${limite}
    `;
  }
  async criarServo(body: unknown, usuarioId: number) {
    const x = objeto(body);
    if (Object.keys(x).length !== 1 || !('pessoaId' in x)) throw new BadRequestException('Informe pessoaId');
    const pessoaId = inteiro(x.pessoaId, 'pessoaId');
    try {
      return await this.db.$transaction(async tx => {
        const rows = await tx.$queryRaw<Array<{ id: number; pessoa_id: number }>>`
          INSERT INTO servos(pessoa_id) VALUES (${pessoaId}) RETURNING id,pessoa_id
        `;
        await tx.$executeRaw`INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo) VALUES (${usuarioId},'servos',${rows[0].id},'CRIAR',${JSON.stringify({ pessoaId })}::jsonb)`;
        return rows[0];
      });
    } catch (e) { return erroBanco(e); }
  }
  async excluirServo(id: number, usuarioId: number) {
    try {
      return await this.db.$transaction(async tx => {
        const rows = await tx.$queryRaw<Array<{ id: number }>>`DELETE FROM servos WHERE id=${id} RETURNING id`;
        if (!rows.length) throw new NotFoundException('Servo não encontrado');
        await tx.$executeRaw`INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo) VALUES (${usuarioId},'servos',${id},'EXCLUIR','{}'::jsonb)`;
        return { ok: true };
      });
    } catch (e) { return erroBanco(e); }
  }
  async auditoria(limite: number) {
    return this.db.$queryRaw<Array<{ id: string; realizado_em: Date; entidade: string; entidade_id: number; acao: string; usuario_email: string }>>`
      SELECT a.id::text AS id,a.realizado_em,a.entidade,a.entidade_id,a.acao,u.email AS usuario_email
      FROM auditoria_operacoes a JOIN usuarios u ON u.id=a.usuario_id
      ORDER BY a.id DESC LIMIT ${limite}
    `;
  }
}
