import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import {
  BadRequestException, ConflictException, ForbiddenException, Injectable,
  NotFoundException, ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { UsuarioSessao } from '../auth/auth.guard';

// ChamaFé 30: os detalhes nunca entram em relatórios, logs ou notificações.
const campos = [
  'alergias', 'condicoesSaude', 'medicamentos', 'restricoesAlimentares',
  'necessidadesAcessibilidade', 'cuidadosImportantes', 'emergenciaNome', 'emergenciaTelefone',
] as const;
type Campo = typeof campos[number];
type Dados = Record<Campo, string> & { apoioEspecial: boolean };
const VERSAO_TERMO = 'eventos-apoio-v1';

type LinhaCifrada = {
  pessoa_id: number; criptografado: Uint8Array; nonce: Uint8Array; tag: Uint8Array;
  compartilhamento_eventos: boolean; atualizado_em: Date;
};

type Candidato = LinhaCifrada & {
  evento_id: number; evento_nome: string; nome_pessoa: string; status_inscricao: string;
};

function idPessoa(usuario: UsuarioSessao): number {
  if (!usuario.pessoaId) throw new ConflictException('Sua conta não possui cadastro pessoal vinculado.');
  return usuario.pessoaId;
}
function chaveSaude(): Buffer {
  const s = process.env.CHAMAFE_DADOS_SAUDE_CHAVE ?? '';
  if (!/^[a-fA-F0-9]{64}$/.test(s))
    throw new ServiceUnavailableException('Dados de saúde ainda não foram ativados pela administração.');
  return Buffer.from(s, 'hex');
}
function validarDados(payload: unknown): { dados: Dados; compartilhar: boolean } {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    throw new BadRequestException('Dados inválidos.');
  const p = payload as Record<string, unknown>;
  if (Object.keys(p).some(x => !['consentimento', 'dados', 'compartilharComEquipe'].includes(x)) ||
      p.consentimento !== true || typeof p.compartilharComEquipe !== 'boolean')
    throw new BadRequestException('É necessário escolher separadamente armazenamento e compartilhamento.');
  const d = p.dados;
  if (!d || typeof d !== 'object' || Array.isArray(d))
    throw new BadRequestException('Dados inválidos.');
  const x = d as Record<string, unknown>;
  if (Object.keys(x).some(k => !campos.includes(k as Campo) && k !== 'apoioEspecial'))
    throw new BadRequestException('Campo não permitido.');
  if (typeof x.apoioEspecial !== 'boolean')
    throw new BadRequestException('Informe se você precisa de apoio especial.');
  const dados = {} as Dados;
  for (const campo of campos) {
    const valor = x[campo] ?? '';
    if (typeof valor !== 'string' || valor.length > (campo === 'emergenciaNome' || campo === 'emergenciaTelefone' ? 160 : 500) ||
        /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(valor))
      throw new BadRequestException('Campo inválido ou longo demais: ' + campo);
    dados[campo] = valor.trim();
  }
  dados.apoioEspecial = x.apoioEspecial;
  if (dados.emergenciaTelefone && !/^[+\d()\s.-]{7,30}$/.test(dados.emergenciaTelefone))
    throw new BadRequestException('Telefone de emergência inválido.');
  return { dados, compartilhar: p.compartilharComEquipe };
}
function cifrar(id: number, dados: Dados, segredo: Buffer) {
  const nonce = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', segredo, nonce);
  c.setAAD(Buffer.from(`chamafe:pessoa-saude:${id}:v1`));
  const criptografado = Buffer.concat([c.update(JSON.stringify(dados), 'utf8'), c.final()]);
  return { nonce, criptografado, tag: c.getAuthTag() };
}
function decifrar(r: Pick<LinhaCifrada, 'pessoa_id' | 'criptografado' | 'nonce' | 'tag'>, segredo: Buffer): Dados {
  try {
    const c = createDecipheriv('aes-256-gcm', segredo, Buffer.from(r.nonce));
    c.setAAD(Buffer.from(`chamafe:pessoa-saude:${r.pessoa_id}:v1`));
    c.setAuthTag(Buffer.from(r.tag));
    const parsed: unknown = JSON.parse(Buffer.concat([
      c.update(Buffer.from(r.criptografado)), c.final(),
    ]).toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Formato inválido');
    const p = parsed as Record<string, unknown>;
    const result = {} as Dados;
    for (const campo of campos) result[campo] = typeof p[campo] === 'string' ? p[campo] as string : '';
    result.apoioEspecial = p.apoioEspecial === true;
    return result;
  } catch {
    throw new ServiceUnavailableException('Os dados protegidos não puderam ser lidos. Contate a administração.');
  }
}
function inteiroPositivo(n: number): number {
  if (!Number.isSafeInteger(n) || n < 1 || n > 2147483647)
    throw new BadRequestException('Identificador inválido.');
  return n;
}

@Injectable()
export class PerfilSaudeService {
  constructor(private readonly db: PrismaService) {}
  private async estrutura() {
    const rows = await this.db.$queryRaw<Array<{saude:string|null;auditoria:string|null;acesso:string|null;coluna:string|null}>>`
      SELECT to_regclass('public.pessoa_dados_sensiveis')::text AS saude,
        to_regclass('public.auditoria_dados_sensiveis')::text AS auditoria,
        to_regclass('public.auditoria_acessos_saude_evento')::text AS acesso,
        (SELECT column_name FROM information_schema.columns WHERE table_schema='public'
          AND table_name='pessoa_dados_sensiveis' AND column_name='compartilhamento_eventos') AS coluna`;
    if (!rows[0]?.saude || !rows[0]?.auditoria || !rows[0]?.acesso || !rows[0]?.coluna)
      throw new ServiceUnavailableException('Módulo de saúde não foi ativado no PostgreSQL (migrações 011 e 012).');
  }
  async consultar(usuario: UsuarioSessao) {
    const pessoaId = idPessoa(usuario);
    const segredo = chaveSaude();
    await this.estrutura();
    const rows = await this.db.$queryRaw<LinhaCifrada[]>`
      SELECT pessoa_id, criptografado, nonce, tag, atualizado_em, compartilhamento_eventos
      FROM pessoa_dados_sensiveis WHERE pessoa_id=${pessoaId} LIMIT 1`;
    if (!rows.length) return { salvo: false, dados: null, compartilharComEquipe: false };
    return { salvo: true, dados: decifrar(rows[0], segredo),
      compartilharComEquipe: rows[0].compartilhamento_eventos, atualizadoEm: rows[0].atualizado_em };
  }
  async historicoAcessos(usuario: UsuarioSessao) {
    const pessoaId = idPessoa(usuario);
    await this.estrutura();
    // Dados de auditoria mínimos: não divulgar e-mails nem detalhes clínicos.
    const acessos = await this.db.$queryRaw<Array<{realizado_em:Date;evento_nome:string|null}>>`
      SELECT a.realizado_em,e.nome AS evento_nome
      FROM auditoria_acessos_saude_evento a LEFT JOIN eventos e ON e.id=a.evento_id
      WHERE a.pessoa_id=${pessoaId} AND a.acao='DETALHES'
      ORDER BY a.realizado_em DESC LIMIT 100`;
    return {acessos};
  }
  async salvar(usuario: UsuarioSessao, payload: unknown) {
    const pessoaId = idPessoa(usuario);
    const segredo = chaveSaude();
    const {dados, compartilhar} = validarDados(payload);
    await this.estrutura();
    // Até existir autorização verificável de responsável legal, não receber dados
    // médicos de menores. Sem nascimento conhecido, também não coletar.
    const maior = await this.db.$queryRaw<Array<{adulto:boolean}>>`
      SELECT (data_nascimento IS NOT NULL AND
        data_nascimento <= (now() AT TIME ZONE 'America/Sao_Paulo')::date - interval '18 years') AS adulto
      FROM pessoas WHERE id=${pessoaId} LIMIT 1`;
    if (!maior[0]?.adulto)
      throw new ConflictException('Para registrar dados de saúde, informe primeiro sua data de nascimento. Menores precisam de autorização de responsável legal verificada, ainda não disponível nesta versão.');
    const {nonce, criptografado, tag} = cifrar(pessoaId, dados, segredo);
    await this.db.$transaction(async tx => {
      await tx.$executeRaw`
        INSERT INTO pessoa_dados_sensiveis(
          pessoa_id, criptografado, nonce, tag, consentimento_em, atualizado_em,
          compartilhamento_eventos, consentimento_compartilhamento_em, versao_termo_compartilhamento
        ) VALUES (
          ${pessoaId}, ${criptografado}, ${nonce}, ${tag}, now(), now(),
          ${compartilhar}, CASE WHEN ${compartilhar} THEN now() ELSE NULL END,
          CASE WHEN ${compartilhar} THEN ${VERSAO_TERMO} ELSE NULL END
        ) ON CONFLICT (pessoa_id) DO UPDATE SET
          criptografado=EXCLUDED.criptografado, nonce=EXCLUDED.nonce, tag=EXCLUDED.tag,
          consentimento_em=now(), atualizado_em=now(),
          compartilhamento_eventos=EXCLUDED.compartilhamento_eventos,
          consentimento_compartilhamento_em=EXCLUDED.consentimento_compartilhamento_em,
          versao_termo_compartilhamento=EXCLUDED.versao_termo_compartilhamento`;
      await tx.$executeRaw`INSERT INTO auditoria_dados_sensiveis(pessoa_id,usuario_id,acao)
        VALUES (${pessoaId},${usuario.id},'SALVAR')`;
    });
    return { ok:true, compartilharComEquipe: compartilhar };
  }
  async revogarCompartilhamento(usuario: UsuarioSessao) {
    const pessoaId = idPessoa(usuario);
    await this.estrutura();
    await this.db.$transaction(async tx => {
      await tx.$executeRaw`UPDATE pessoa_dados_sensiveis SET compartilhamento_eventos=false,
        consentimento_compartilhamento_em=NULL, versao_termo_compartilhamento=NULL,
        atualizado_em=now() WHERE pessoa_id=${pessoaId}`;
      await tx.$executeRaw`INSERT INTO auditoria_dados_sensiveis(pessoa_id,usuario_id,acao)
        VALUES (${pessoaId},${usuario.id},'SALVAR')`;
    });
    return { ok:true, compartilharComEquipe:false };
  }
  async excluir(usuario: UsuarioSessao) {
    const pessoaId = idPessoa(usuario);
    await this.estrutura();
    await this.db.$transaction(async tx => {
      await tx.$executeRaw`DELETE FROM pessoa_dados_sensiveis WHERE pessoa_id=${pessoaId}`;
      await tx.$executeRaw`INSERT INTO auditoria_dados_sensiveis(pessoa_id,usuario_id,acao)
        VALUES (${pessoaId},${usuario.id},'EXCLUIR')`;
    });
    return { ok:true };
  }

  private async verificarEvento(usuario: UsuarioSessao, eventoId: number) {
    inteiroPositivo(eventoId);
    if (usuario.papel !== 'COORDENADOR' && usuario.papel !== 'ADMIN_GERAL')
      throw new ForbiddenException('Acesso não autorizado.');
    const rows=await this.db.$queryRaw<Array<{id:number}>>`
      SELECT e.id FROM eventos e WHERE e.id=${eventoId}
        AND e.status <> 'Cancelado'
        AND e.data_fim >= current_date - interval '30 days'
        AND (${usuario.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
          SELECT 1 FROM coordenacoes_evento ce
          WHERE ce.evento_id=e.id AND ce.usuario_id=${usuario.id})) LIMIT 1`;
    if (!rows.length) throw new NotFoundException('Evento não encontrado ou não autorizado.');
  }
  private async candidatos(usuario: UsuarioSessao, eventoId?: number): Promise<Candidato[]> {
    // Mesmo para administradores, só participantes de eventos e com consentimento ativo.
    // LIMIT + rejeição impedem que um relatório parcial seja confundido com cobertura total.
    const rows=await this.db.$queryRaw<Candidato[]>`
      SELECT DISTINCT ON (e.id,c.pessoa_id)
        e.id AS evento_id, e.nome AS evento_nome, c.pessoa_id,
        p.nome AS nome_pessoa, c.status_inscricao,
        s.criptografado,s.nonce,s.tag,s.compartilhamento_eventos,s.atualizado_em
      FROM eventos e
      JOIN campistas c ON c.evento_id=e.id
      JOIN pessoas p ON p.id=c.pessoa_id
      JOIN pessoa_dados_sensiveis s ON s.pessoa_id=c.pessoa_id
      WHERE e.status <> 'Cancelado'
        AND e.data_fim >= current_date - interval '30 days'
        AND s.compartilhamento_eventos=true AND s.consentimento_compartilhamento_em IS NOT NULL
        AND c.status_inscricao IN ('Aprovado','Lista de espera')
        AND p.data_nascimento IS NOT NULL AND p.data_nascimento <= current_date - interval '18 years'
        AND (${eventoId ?? null}::integer IS NULL OR e.id=${eventoId ?? null}::integer)
        AND (${usuario.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
          SELECT 1 FROM coordenacoes_evento ce
          WHERE ce.evento_id=e.id AND ce.usuario_id=${usuario.id}))
      ORDER BY e.id,c.pessoa_id,c.id DESC LIMIT 5001`;
    if (rows.length>5000) throw new ServiceUnavailableException('Muitos registros para esta consulta. Solicite revisão da equipe de TI.');
    return rows;
  }
  async avisos(usuario: UsuarioSessao) {
    // Resumo sem nome, diagnóstico ou contato. A leitura exige login e perfil na controller.
    chaveSaude();await this.estrutura();
    const candidatos=await this.candidatos(usuario);
    const chave=chaveSaude();
    const eventos=new Map<number,{eventoId:number;nome:string;quantidade:number;compartilhados:number}>();
    for (const c of candidatos) {
      // Contagem agregada: autorização de compartilhamento não implica pedido de ajuda.
      // Avisos continuam limitados a pedidos explícitos de apoio.
      const pediuApoio = decifrar(c,chave).apoioEspecial;
      const v=eventos.get(c.evento_id) ??
        {eventoId:c.evento_id,nome:c.evento_nome,quantidade:0,compartilhados:0};
      v.compartilhados++;
      if (pediuApoio) v.quantidade++;
      eventos.set(c.evento_id,v);
    }
    await this.db.$executeRaw`INSERT INTO auditoria_acessos_saude_evento(usuario_id,acao,finalidade)
      VALUES (${usuario.id},'RESUMO','APOIO_EVENTO')`;
    return { eventos:Array.from(eventos.values()),consultadoEm:new Date().toISOString() };
  }
  async pessoasComAvisos(usuario: UsuarioSessao, eventoId: number) {
    await this.estrutura();await this.verificarEvento(usuario,eventoId);
    const linhas=await this.candidatos(usuario,eventoId);
    const segredo=chaveSaude();
    // A listagem inclui quem consentiu compartilhar dados, independentemente de pedir apoio.
    // A confirmação explícita continua obrigatória antes de abrir qualquer detalhe clínico.
    const pessoas=linhas.map(x=>({pessoaId:x.pessoa_id,nome:x.nome_pessoa,
      situacao:x.status_inscricao,apoioEspecial:decifrar(x,segredo).apoioEspecial}));
    await this.db.$executeRaw`INSERT INTO auditoria_acessos_saude_evento(usuario_id,evento_id,acao,finalidade)
      VALUES (${usuario.id},${eventoId},'LISTAR','APOIO_EVENTO')`;
    return {pessoas};
  }
  async detalhesEvento(usuario: UsuarioSessao, eventoId: number, pessoaId: number, finalidade: string) {
    inteiroPositivo(pessoaId);
    if(finalidade !== 'APOIO_EVENTO') throw new BadRequestException('Informe a finalidade do acesso.');
    await this.estrutura();await this.verificarEvento(usuario,eventoId);
    return this.db.$transaction(async tx => {
    const rows=await tx.$queryRaw<Candidato[]>`
      SELECT e.id AS evento_id,e.nome AS evento_nome,c.pessoa_id,p.nome AS nome_pessoa,c.status_inscricao,
        s.criptografado,s.nonce,s.tag,s.compartilhamento_eventos,s.atualizado_em
      FROM eventos e JOIN campistas c ON c.evento_id=e.id
      JOIN pessoas p ON p.id=c.pessoa_id
      JOIN pessoa_dados_sensiveis s ON s.pessoa_id=c.pessoa_id
      WHERE e.id=${eventoId} AND c.pessoa_id=${pessoaId}
        AND c.status_inscricao IN ('Aprovado','Lista de espera')
        AND p.data_nascimento IS NOT NULL AND p.data_nascimento <= current_date - interval '18 years'
        AND e.status <> 'Cancelado' AND e.data_fim >= current_date - interval '30 days'
        AND s.compartilhamento_eventos=true AND s.consentimento_compartilhamento_em IS NOT NULL
        AND (${usuario.papel==='ADMIN_GERAL'}::boolean OR EXISTS (
          SELECT 1 FROM coordenacoes_evento ce WHERE ce.evento_id=e.id AND ce.usuario_id=${usuario.id}))
      ORDER BY c.id DESC LIMIT 1 FOR SHARE OF s`;
    if (!rows.length) throw new NotFoundException('Não há compartilhamento autorizado para este participante e evento.');
    const dados=decifrar(rows[0],chaveSaude());
    // Autorização ativa + inscrição + papel + evento habilitam consulta; pedido de apoio não é exigido.
    // Auditoria concluída antes de entregar os dados para o cliente.
    await tx.$executeRaw`INSERT INTO auditoria_acessos_saude_evento(usuario_id,evento_id,pessoa_id,acao,finalidade)
      VALUES (${usuario.id},${eventoId},${pessoaId},'DETALHES','APOIO_EVENTO')`;
    return {pessoa:{nome:rows[0].nome_pessoa,situacao:rows[0].status_inscricao},dados};
    });
  }
}
