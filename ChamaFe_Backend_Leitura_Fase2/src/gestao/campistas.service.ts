import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { UsuarioSessao } from '../auth/auth.guard';
import { auditar, escolha, erroBanco, filtroBusca, int, opcional, registro } from './util';

type Evento = { id:number; status:string; futuro:boolean; limite_participantes:number };
@Injectable()
export class CampistasService {
  constructor(private readonly db: PrismaService) {}
  pessoas(busca: string) {
    return this.db.$queryRaw<Array<{id:number;nome:string}>>`
      SELECT id,nome FROM pessoas WHERE (${filtroBusca(busca)}='' OR nome ILIKE '%' || ${busca} || '%') ORDER BY nome,id LIMIT 300`;
  }
  eventos() {
    return this.db.$queryRaw<Array<{id:number;nome:string;status:string;limite_participantes:number;data_inicio:Date}>>`
      SELECT id,nome,status,limite_participantes,data_inicio FROM eventos ORDER BY data_inicio DESC,id DESC LIMIT 250`;
  }
  async listar(eventoId: number) {
    return this.db.$queryRaw<Array<{id:number;pessoa_id:number;nome:string;evento_id:number;responsavel:string;status_inscricao:string;presenca:string|null}>>`
      SELECT c.id,c.pessoa_id,p.nome,c.evento_id,c.responsavel,c.status_inscricao,pc.situacao AS presenca
      FROM campistas c JOIN pessoas p ON p.id=c.pessoa_id LEFT JOIN presencas_campistas pc ON pc.campista_id=c.id WHERE c.evento_id=${eventoId}
      ORDER BY CASE c.status_inscricao WHEN 'Aprovado' THEN 0 ELSE 1 END,p.nome,c.id LIMIT 1000`;
  }
  private async verificarEvento(tx: { $queryRaw: PrismaService['$queryRaw'] }, eventoId:number, novoStatus: string, excluirId: number|null) {
    const rows = await tx.$queryRaw<Evento[]>`
      SELECT id,status,
        (data_inicio > (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS futuro,
        limite_participantes
      FROM eventos WHERE id=${eventoId} FOR UPDATE`;
    const e=rows[0]; if (!e) throw new NotFoundException('Evento não encontrado');
    if (e.status!=='Inscrições abertas' || !e.futuro)
      throw new ConflictException('Inscrições indisponíveis: evento fechado ou iniciado');
    if (novoStatus==='Aprovado' && e.limite_participantes>0) {
      const contagem=await tx.$queryRaw<Array<{total:number}>>`
        SELECT count(*)::int AS total FROM campistas WHERE evento_id=${eventoId}
          AND status_inscricao='Aprovado' AND (${excluirId}::integer IS NULL OR id<>${excluirId}::integer)`;
      if (contagem[0].total>=e.limite_participantes) throw new ConflictException('Limite de vagas aprovadas atingido: use Lista de espera');
    }
  }
  async criar(body:unknown,usuario:UsuarioSessao) {
    const o=registro(body,['eventoId','pessoaId','responsavel','status']);
    const eventoId=int(o.eventoId,'eventoId'), pessoaId=int(o.pessoaId,'pessoaId');
    const responsavel=opcional(o.responsavel,'responsavel',160);
    const status=escolha(o.status,'status',['Aprovado','Lista de espera']);
    try { return await this.db.$transaction(async tx => {
      await this.verificarEvento(tx,eventoId,status,null);
      const rows=await tx.$queryRaw<Array<{id:number}>>`
        INSERT INTO campistas(evento_id,pessoa_id,responsavel,status_inscricao,historico_saude)
        VALUES (${eventoId},${pessoaId},${responsavel},${status},'') RETURNING id`;
      await auditar(tx,usuario,'campistas',rows[0].id,'CRIAR',{eventoId,pessoaId,status});
      return {id:rows[0].id};
    }); } catch(e){return erroBanco(e);}
  }
  async editar(id:number,body:unknown,usuario:UsuarioSessao) {
    const o=registro(body,['responsavel','status']);
    if (Object.keys(o).length===0) throw new BadRequestException('Informe campos para atualizar');
    try { return await this.db.$transaction(async tx => {
      const ref=await tx.$queryRaw<Array<{evento_id:number}>>`SELECT evento_id FROM campistas WHERE id=${id}`;
      if(!ref.length)throw new NotFoundException('Inscrição não encontrada');
      const eventoId=ref[0].evento_id;
      // Bloqueio de evento é consistente com inserções e confirmação de vagas.
      await this.verificarEvento(tx,eventoId,'Lista de espera',null);
      const atual=await tx.$queryRaw<Array<{responsavel:string;status_inscricao:string}>>`
        SELECT responsavel,status_inscricao FROM campistas WHERE id=${id} AND evento_id=${eventoId} FOR UPDATE`;
      if(!atual.length)throw new ConflictException('Inscrição alterada durante a operação; tente novamente');
      const status=o.status===undefined?atual[0].status_inscricao:escolha(o.status,'status',['Aprovado','Lista de espera']);
      const responsavel=o.responsavel===undefined?atual[0].responsavel:opcional(o.responsavel,'responsavel',160);
      if (status==='Aprovado' && atual[0].status_inscricao!=='Aprovado') await this.verificarEvento(tx,eventoId,status,id);
      await tx.$executeRaw`UPDATE campistas SET status_inscricao=${status},responsavel=${responsavel} WHERE id=${id}`;
      await auditar(tx,usuario,'campistas',id,'EDITAR',{status});
      return {ok:true};
    }); } catch(e){return erroBanco(e);}
  }
  async remover(id:number,usuario:UsuarioSessao) {
    try { return await this.db.$transaction(async tx=>{
      const ref=await tx.$queryRaw<Array<{evento_id:number}>>`SELECT evento_id FROM campistas WHERE id=${id}`;
      if(!ref.length)throw new NotFoundException('Inscrição não encontrada');
      await this.verificarEvento(tx,ref[0].evento_id,'Lista de espera',null);
      const rows=await tx.$queryRaw<Array<{id:number}>>`DELETE FROM campistas WHERE id=${id} AND evento_id=${ref[0].evento_id} RETURNING id`;
      if(!rows.length)throw new ConflictException('Inscrição alterada durante a exclusão');
      await auditar(tx,usuario,'campistas',id,'EXCLUIR',{});
      return {ok:true};
    }); }catch(e){return erroBanco(e);}
  }
}
