import {
  BadRequestException, ConflictException, HttpException, Injectable,
  InternalServerErrorException, NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { UsuarioSessao } from '../auth/auth.guard';

type Perfil = { id: number; nome: string; email: string | null; telefone: string | null; data_nascimento: Date | null;
  cpf_cadastrado: boolean; cep: string | null; logradouro: string | null; numero: string | null;
  complemento: string | null; bairro: string | null; cidade: string | null; uf: string | null };
type Inscricao = { id: number; evento_id: number; nome: string; tipo_evento: string;
  data_inicio: Date; status_evento: string; status_inscricao: string; criado_em: Date; responsavel: string };
type Evento = { id: number; nome: string; tipo_evento: string; data_inicio: Date; data_fim: Date; limite_participantes: number; vagas_disponiveis: number | null };

function idPositivo(valor: unknown): number {
  if (typeof valor !== 'number' || !Number.isSafeInteger(valor) || valor < 1 || valor > 2147483647)
    throw new BadRequestException('Identificador de evento inválido');
  return valor;
}
function pessoaVinculada(usuario: UsuarioSessao): number {
  if (!usuario.pessoaId) throw new ConflictException('A conta não possui cadastro de pessoa vinculado. Contate a administração.');
  return usuario.pessoaId;
}
function corpo(v: unknown, permitidos: readonly string[]) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new BadRequestException('Envie um objeto JSON');
  const o = v as Record<string, unknown>;
  if (!Object.keys(o).length || Object.keys(o).some(k => !permitidos.includes(k)))
    throw new BadRequestException('Campos não autorizados');
  return o;
}
function erroSeguro(e: unknown): never {
  if (e instanceof HttpException) throw e;
  const v = e as { code?: string; meta?: { code?: string; message?: string } };
  if (v?.code === 'P2002' || v?.meta?.code === '23505' ||
      /duplicate key|unique constraint/i.test(String(v?.meta?.message ?? '')))
    throw new ConflictException('Você já possui uma inscrição neste evento');
  throw new InternalServerErrorException('Operação indisponível. Consulte o administrador.');
}

@Injectable()
export class AutoatendimentoService {
  constructor(private readonly db: PrismaService) {}

  async perfil(usuario: UsuarioSessao): Promise<Perfil> {
    const pessoaId = pessoaVinculada(usuario);
    const rows = await this.db.$queryRaw<Perfil[]>`
      SELECT id,nome,email,telefone,data_nascimento,(cpf IS NOT NULL) AS cpf_cadastrado,
        cep,logradouro,numero,complemento,bairro,cidade,uf FROM pessoas WHERE id=${pessoaId} LIMIT 1`;
    if (!rows.length) throw new NotFoundException('Cadastro pessoal não encontrado');
    return rows[0];
  }

  async atualizarContato(usuario: UsuarioSessao, body: unknown) {
    const pessoaId = pessoaVinculada(usuario);
    const o = corpo(body, ['telefone', 'dataNascimento','cpf','cep','logradouro','numero','complemento','bairro','cidade','uf']);
    const temTelefone = Object.prototype.hasOwnProperty.call(o, 'telefone');
    const temNascimento = Object.prototype.hasOwnProperty.call(o, 'dataNascimento');
    let telefone: string | null = null;
    if (temTelefone) {
      if (o.telefone !== null && typeof o.telefone !== 'string') throw new BadRequestException('Telefone inválido');
      const novo = typeof o.telefone === 'string' ? o.telefone.trim() : '';
      if (novo && (novo.length > 30 || !/^[+\d()\s.-]{7,30}$/.test(novo)))
        throw new BadRequestException('Telefone deve conter de 7 a 30 caracteres numéricos ou separadores');
      telefone = novo || null;
    }
    let nascimento: string | null = null;
    if (temNascimento) {
      if (typeof o.dataNascimento !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.dataNascimento))
        throw new BadRequestException('Informe a data de nascimento no formato AAAA-MM-DD');
      const valor = o.dataNascimento;
      const dt = new Date(`${valor}T00:00:00.000Z`);
      if (!Number.isFinite(dt.getTime()) || dt.toISOString().slice(0, 10) !== valor || valor < '1900-01-01')
        throw new BadRequestException('Data de nascimento inválida');
      nascimento = valor;
    }
    // CPF só pode ser informado uma vez por autoatendimento; nunca o devolvemos na API.
    let novoCpf: string | null = null;
    if ('cpf' in o) {
      if (typeof o.cpf !== 'string') throw new BadRequestException('CPF inválido');
      novoCpf = o.cpf.replace(/[.\-\s]/g,'');
      if (!/^\d{11}$/.test(novoCpf) || /^(\d)\1{10}$/.test(novoCpf)) throw new BadRequestException('CPF inválido');
      for (let n=9;n<=10;n++) {
        let soma=0; for (let i=0;i<n;i++) soma+=Number(novoCpf[i])*(n+1-i);
        if (soma*10%11%10!==Number(novoCpf[n])) throw new BadRequestException('CPF inválido');
      }
    }
    const endereco: Record<string,string|null> = {};
    const maximos: Record<string,number> = {cep:8,logradouro:160,numero:20,complemento:120,bairro:100,cidade:100,uf:2};
    for (const chave of Object.keys(maximos)) {
      if (!(chave in o)) continue;
      if (typeof o[chave] !== 'string' && o[chave] !== null) throw new BadRequestException(`Campo ${chave} inválido`);
      const valor = typeof o[chave]==='string' ? (o[chave] as string).trim() : '';
      if (chave==='cep' && valor && !/^\d{8}$/.test(valor.replace(/-/g,''))) throw new BadRequestException('CEP inválido');
      if (chave==='uf' && valor && !/^[A-Za-z]{2}$/.test(valor)) throw new BadRequestException('UF inválida');
      if (valor.length>maximos[chave] && !(chave==='cep' && /^\d{5}-\d{3}$/.test(valor))) throw new BadRequestException(`Campo ${chave} muito longo`);
      endereco[chave] = valor ? (chave==='cep'?valor.replace(/-/g,''):chave==='uf'?valor.toUpperCase():valor) : null;
    }
    try {
      return await this.db.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<Array<{ id: number; data_nascimento: Date | null; cpf_cadastrado: boolean; hoje: string }>>`
          SELECT id,data_nascimento,(cpf IS NOT NULL) AS cpf_cadastrado,(now() AT TIME ZONE 'America/Sao_Paulo')::date::text AS hoje
          FROM pessoas WHERE id=${pessoaId} FOR UPDATE`;
        if (!rows.length) throw new NotFoundException('Cadastro pessoal não encontrado');
        if (temNascimento) {
          if (rows[0].data_nascimento !== null)
            throw new ConflictException('Nascimento já informado. Para corrigir um erro, procure a administração.');
          if (nascimento === null || nascimento > rows[0].hoje)
            throw new BadRequestException('Nascimento não pode estar no futuro');
        }
        if (novoCpf !== null) {
          if (rows[0].cpf_cadastrado) throw new ConflictException('CPF já registrado. Para corrigir, procure a administração.');
          try {
            await tx.$executeRaw`UPDATE pessoas SET cpf=${novoCpf},atualizado_em=now() WHERE id=${pessoaId}`;
          } catch (e) {
            const v=e as {code?:string; meta?:{code?:string}};
            if (v.code==='P2002'||v.meta?.code==='23505') throw new ConflictException('CPF já cadastrado em outra pessoa');
            throw e;
          }
        }
        if ('cep' in endereco) await tx.$executeRaw`UPDATE pessoas SET cep=${endereco.cep},atualizado_em=now() WHERE id=${pessoaId}`;
        if ('logradouro' in endereco) await tx.$executeRaw`UPDATE pessoas SET logradouro=${endereco.logradouro},atualizado_em=now() WHERE id=${pessoaId}`;
        if ('numero' in endereco) await tx.$executeRaw`UPDATE pessoas SET numero=${endereco.numero},atualizado_em=now() WHERE id=${pessoaId}`;
        if ('complemento' in endereco) await tx.$executeRaw`UPDATE pessoas SET complemento=${endereco.complemento},atualizado_em=now() WHERE id=${pessoaId}`;
        if ('bairro' in endereco) await tx.$executeRaw`UPDATE pessoas SET bairro=${endereco.bairro},atualizado_em=now() WHERE id=${pessoaId}`;
        if ('cidade' in endereco) await tx.$executeRaw`UPDATE pessoas SET cidade=${endereco.cidade},atualizado_em=now() WHERE id=${pessoaId}`;
        if ('uf' in endereco) await tx.$executeRaw`UPDATE pessoas SET uf=${endereco.uf},atualizado_em=now() WHERE id=${pessoaId}`;
        if (temTelefone) await tx.$executeRaw`
          UPDATE pessoas SET telefone=${telefone},atualizado_em=now() WHERE id=${pessoaId}`;
        if (temNascimento) await tx.$executeRaw`
          UPDATE pessoas SET data_nascimento=${nascimento}::date,atualizado_em=now() WHERE id=${pessoaId}`;
        const campos = [...(temTelefone ? ['telefone'] : []), ...(temNascimento ? ['data_nascimento'] : []), ...(novoCpf ? ['cpf'] : []), ...Object.keys(endereco)];
        await tx.$executeRaw`
          INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo)
          VALUES (${usuario.id},'pessoas',${pessoaId},'EDITAR',
            ${JSON.stringify({campos, origem:'autoatendimento'})}::jsonb)`;
        return { ok: true };
      });
    } catch (e) { return erroSeguro(e); }
  }

  eventos(): Promise<Evento[]> {
    // Inscrições ainda abertas no dia de início. Só existe data, sem hora de corte.
    return this.db.$queryRaw<Evento[]>`
      SELECT e.id,e.nome,t.nome AS tipo_evento,e.data_inicio,e.data_fim,e.limite_participantes,
        CASE WHEN e.limite_participantes=0 THEN NULL
             ELSE GREATEST(0,e.limite_participantes-(
               SELECT count(*)::int FROM campistas c
               WHERE c.evento_id=e.id AND c.status_inscricao='Aprovado')) END AS vagas_disponiveis
      FROM eventos e JOIN tipos_evento t ON t.id=e.tipo_evento_id
      WHERE e.status='Inscrições abertas'
        AND e.data_inicio >= (now() AT TIME ZONE 'America/Sao_Paulo')::date
      ORDER BY e.data_inicio,e.id LIMIT 150`;
  }

  inscricoes(usuario: UsuarioSessao): Promise<Inscricao[]> {
    const pessoaId = pessoaVinculada(usuario);
    return this.db.$queryRaw<Inscricao[]>`
      SELECT c.id,c.evento_id,e.nome,t.nome AS tipo_evento,e.data_inicio,
        e.status AS status_evento,c.status_inscricao,c.criado_em,c.responsavel
      FROM campistas c JOIN eventos e ON e.id=c.evento_id
      JOIN tipos_evento t ON t.id=e.tipo_evento_id
      WHERE c.pessoa_id=${pessoaId}
      ORDER BY e.data_inicio DESC,c.id DESC LIMIT 150`;
  }

  async solicitarInscricao(usuario: UsuarioSessao, body: unknown) {
    const pessoaId = pessoaVinculada(usuario);
    const o = corpo(body,['eventoId','responsavel','areaPreferidaId','segundaAreaId']);
    if (!Object.prototype.hasOwnProperty.call(o,'eventoId'))
      throw new BadRequestException('Informe o evento');
    const eventoId = idPositivo(o.eventoId);
    const temPreferencia = 'areaPreferidaId' in o || 'segundaAreaId' in o;
    const areaPreferidaId = 'areaPreferidaId' in o ? idPositivo(o.areaPreferidaId) : null;
    const segundaAreaId = 'segundaAreaId' in o && o.segundaAreaId !== null ? idPositivo(o.segundaAreaId) : null;
    if (segundaAreaId && segundaAreaId===areaPreferidaId) throw new BadRequestException('Escolha áreas diferentes');
    if (Object.prototype.hasOwnProperty.call(o,'responsavel') && typeof o.responsavel !== 'string')
      throw new BadRequestException('Nome do responsável inválido');
    const responsavel = typeof o.responsavel === 'string' ? o.responsavel.trim().replace(/\s+/g,' ') : '';
    if (responsavel.length > 160 || /[\x00-\x1F\x7F]/.test(responsavel))
      throw new BadRequestException('Nome do responsável inválido');
    try {
      return await this.db.$transaction(async (tx) => {
        // Bloquear o evento serializa aprovações concorrentes e respeita o limite de vagas.
        const eventos = await tx.$queryRaw<Array<{ id: number; status: string; disponivel: boolean; limite_participantes: number; reciclagem: boolean; ano: number }>>`
          SELECT id,status,(data_inicio >= (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS disponivel,
            limite_participantes,
            EXISTS(SELECT 1 FROM tipos_evento t WHERE t.id=eventos.tipo_evento_id AND lower(t.nome)='reciclagem') AS reciclagem,
            extract(year FROM data_inicio)::int+1 AS ano
          FROM eventos WHERE id=${eventoId} FOR UPDATE`;
        if (!eventos.length) throw new NotFoundException('Evento não encontrado');
        const e = eventos[0];
        if (temPreferencia && !e.reciclagem) throw new BadRequestException('Preferência só pode ser enviada na reciclagem');
        if (e.reciclagem && !areaPreferidaId) throw new BadRequestException('Selecione uma área para servir no próximo ano');
        if (e.status !== 'Inscrições abertas' || !e.disponivel)
          throw new ConflictException('As inscrições deste evento já encerraram');
        const dados = await tx.$queryRaw<Array<{ data_nascimento: Date | null; adulto: boolean }>>`
          SELECT data_nascimento,
            (data_nascimento IS NOT NULL AND data_nascimento <=
              (now() AT TIME ZONE 'America/Sao_Paulo')::date - INTERVAL '18 years') AS adulto
          FROM pessoas WHERE id=${pessoaId} FOR SHARE`;
        if (!dados.length) throw new NotFoundException('Cadastro pessoal não encontrado');
        if (!dados[0].data_nascimento)
          throw new ConflictException('Complete sua data de nascimento antes de se inscrever');
        const adulto = dados[0].adulto;
        if (!adulto && (responsavel.length < 5 || responsavel.length > 160))
          throw new BadRequestException('Para menores de idade, informe o nome do responsável (5 a 160 caracteres)');
        // O bloqueio FOR UPDATE do evento serializa inscrições no mesmo evento.
        const jaInscrito = await tx.$queryRaw<Array<{ id: number }>>`
          SELECT id FROM campistas WHERE evento_id=${eventoId} AND pessoa_id=${pessoaId} LIMIT 1`;
        if (jaInscrito.length) throw new ConflictException('Você já está inscrito neste evento');
        // Um cadastro do tipo menor não implica comprovação da autorização do responsável.
        // Sua inscrição não será aprovada automaticamente.
        const aprovados = await tx.$queryRaw<Array<{ total: number }>>`
          SELECT count(*)::int AS total FROM campistas WHERE evento_id=${eventoId} AND status_inscricao='Aprovado'`;
        const temVaga = e.limite_participantes === 0 || aprovados[0].total < e.limite_participantes;
        const status = adulto && temVaga ? 'Aprovado' : 'Lista de espera';
        const motivo = !adulto ? 'verificar_autorizacao_responsavel' : (temVaga ? 'vaga_disponivel' : 'lotado');
        const rows = await tx.$queryRaw<Array<{ id: number }>>`
          INSERT INTO campistas(evento_id,pessoa_id,responsavel,historico_saude,status_inscricao)
          VALUES (${eventoId},${pessoaId},${adulto ? '' : responsavel},'',${status}) RETURNING id`;
        if (e.reciclagem && areaPreferidaId) {
          const ids=await tx.$queryRaw<Array<{id:number}>>`SELECT id FROM areas_servico WHERE ativo=TRUE AND (id=${areaPreferidaId} OR id=${segundaAreaId})`;
          if (!ids.some(a=>a.id===areaPreferidaId) || (segundaAreaId && !ids.some(a=>a.id===segundaAreaId)))
            throw new BadRequestException('Área de serviço inválida');
          await tx.$executeRaw`INSERT INTO preferencias_reciclagem(campista_id,area_id,segunda_area_id,ano_referencia)
            VALUES (${rows[0].id},${areaPreferidaId},${segundaAreaId},${e.ano})`;
        }
        await tx.$executeRaw`
          INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo)
          VALUES (${usuario.id},'campistas',${rows[0].id},'CRIAR',
            ${JSON.stringify({ origem:'autoatendimento', eventoId, status, motivo })}::jsonb)`;
        return { id: rows[0].id, statusInscricao: status, motivo };
      });
    } catch (e) { return erroSeguro(e); }
  }

  async cancelarInscricao(usuario: UsuarioSessao, inscricaoId: number) {
    const pessoaId = pessoaVinculada(usuario);
    try {
      return await this.db.$transaction(async (tx) => {
        // Os campos do evento são bloqueados para impedir encerramento concorrente.
        const ref = await tx.$queryRaw<Array<{ evento_id: number }>>`
          SELECT evento_id FROM campistas WHERE id=${inscricaoId} AND pessoa_id=${pessoaId}`;
        if (!ref.length) throw new NotFoundException('Inscrição não encontrada');
        const eventoId = ref[0].evento_id;
        const eventos = await tx.$queryRaw<Array<{ id: number; status: string; futuro: boolean }>>`
          SELECT id,status,(data_inicio >= (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS futuro FROM eventos WHERE id=${eventoId} FOR UPDATE`;
        if (!eventos.length) throw new NotFoundException('Evento não encontrado');
        if (eventos[0].status !== 'Inscrições abertas' || !eventos[0].futuro)
          throw new ConflictException('O cancelamento online encerrou. Procure a administração.');
        // Retém a auditoria, mas apaga preferências apenas quando o cancelamento
        // ainda é permitido. Participação já confirmada é protegida pela FK.
        await tx.$executeRaw`DELETE FROM preferencias_reciclagem WHERE campista_id=${inscricaoId}`;
        const removidos = await tx.$queryRaw<Array<{ id: number; status_inscricao: string }>>`
          DELETE FROM campistas WHERE id=${inscricaoId} AND pessoa_id=${pessoaId} RETURNING id,status_inscricao`;
        if (!removidos.length) throw new NotFoundException('Inscrição não encontrada');
        await tx.$executeRaw`
          INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo)
          VALUES (${usuario.id},'campistas',${inscricaoId},'EXCLUIR',
            ${JSON.stringify({ origem: 'autoatendimento', eventoId, statusAnterior: removidos[0].status_inscricao })}::jsonb)`;
        return { ok: true };
      });
    } catch (e) { return erroSeguro(e); }
  }
}
