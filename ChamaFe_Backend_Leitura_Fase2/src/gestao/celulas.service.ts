import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { UsuarioSessao } from '../auth/auth.guard';
import { auditar, dataISO, escolha, erroBanco, int, opcional, registro, texto } from './util';

@Injectable()
export class CelulasService {
 constructor(private readonly db:PrismaService){}
 listar(){return this.db.$queryRaw<Array<{id:number;nome:string;lider:string;supervisor:string;regiao:string;status:string;ativos:number}>>`
   SELECT c.id,c.nome,c.lider,c.supervisor,c.regiao,c.status,
   (SELECT count(*)::int FROM membros_celula m WHERE m.celula_id=c.id AND m.status='Ativo') AS ativos
   FROM celulas c ORDER BY c.nome,c.id LIMIT 300`;
 }
 membros(celulaId:number){return this.db.$queryRaw<Array<{id:number;pessoa_id:number;nome:string;data_entrada:Date;data_saida:Date|null;status:string}>>`
   SELECT m.id,m.pessoa_id,p.nome,m.data_entrada,m.data_saida,m.status FROM membros_celula m JOIN pessoas p ON p.id=m.pessoa_id
   WHERE m.celula_id=${celulaId} ORDER BY (m.status='Ativo') DESC,p.nome,m.id LIMIT 500`;
 }
 private dados(body:unknown){
   const o=registro(body,['nome','lider','supervisor','regiao','status']);
   return {nome:texto(o.nome,'nome',2,160),lider:opcional(o.lider,'lider',160),supervisor:opcional(o.supervisor,'supervisor',160),regiao:opcional(o.regiao,'regiao',100),status:escolha(o.status,'status',['Ativa','Inativa'])};
 }
 async criar(body:unknown,user:UsuarioSessao){const x=this.dados(body);
  try{return await this.db.$transaction(async tx=>{
    const r=await tx.$queryRaw<Array<{id:number}>>`INSERT INTO celulas(nome,lider,supervisor,regiao,status)
      VALUES(${x.nome},${x.lider},${x.supervisor},${x.regiao},${x.status}) RETURNING id`;
    await auditar(tx,user,'celulas',r[0].id,'CRIAR',{status:x.status});return {id:r[0].id};
  });}catch(e){return erroBanco(e);}
 }
 async editar(id:number,body:unknown,user:UsuarioSessao){const x=this.dados(body);
  try{return await this.db.$transaction(async tx=>{
    const r=await tx.$queryRaw<Array<{id:number}>>`UPDATE celulas SET nome=${x.nome},lider=${x.lider},supervisor=${x.supervisor},regiao=${x.regiao},status=${x.status}
      WHERE id=${id} RETURNING id`;
    if(!r.length)throw new NotFoundException('Célula não encontrada');
    await auditar(tx,user,'celulas',id,'EDITAR',{status:x.status});return {ok:true};
  });}catch(e){return erroBanco(e);}
 }
 async remover(id:number,user:UsuarioSessao){try{return await this.db.$transaction(async tx=>{
    const r=await tx.$queryRaw<Array<{id:number}>>`DELETE FROM celulas WHERE id=${id} RETURNING id`;
    if(!r.length)throw new NotFoundException('Célula não encontrada');
    await auditar(tx,user,'celulas',id,'EXCLUIR',{});return {ok:true};
  });}catch(e){return erroBanco(e);}}
 async adicionarMembro(body:unknown,user:UsuarioSessao){
   const o=registro(body,['pessoaId','celulaId','dataEntrada','eventoOrigemId']);
   const pessoaId=int(o.pessoaId,'pessoaId'),celulaId=int(o.celulaId,'celulaId');
   const entrada=dataISO(o.dataEntrada,'dataEntrada');
   const evento=o.eventoOrigemId===undefined||o.eventoOrigemId===null?null:int(o.eventoOrigemId,'eventoOrigemId');
   try{return await this.db.$transaction(async tx=>{
     const cel=await tx.$queryRaw<Array<{status:string}>>`SELECT status FROM celulas WHERE id=${celulaId} FOR UPDATE`;
     if(!cel.length)throw new NotFoundException('Célula não encontrada');
     if(cel[0].status!=='Ativa')throw new ConflictException('Não é possível adicionar membro a célula inativa');
     const r=await tx.$queryRaw<Array<{id:number}>>`INSERT INTO membros_celula(pessoa_id,celula_id,evento_origem_id,data_entrada,status)
       VALUES(${pessoaId},${celulaId},${evento},${entrada}::date,'Ativo') RETURNING id`;
     await auditar(tx,user,'membros_celula',r[0].id,'CRIAR',{celulaId,pessoaId});return {id:r[0].id};
   });}catch(e){return erroBanco(e);}
 }
 async encerrarMembro(id:number,body:unknown,user:UsuarioSessao){
   const o=registro(body,['dataSaida']);const saida=dataISO(o.dataSaida,'dataSaida');
   try{return await this.db.$transaction(async tx=>{
     const r=await tx.$queryRaw<Array<{id:number}>>`
       UPDATE membros_celula SET status='Inativo',data_saida=${saida}::date WHERE id=${id} AND status='Ativo' AND data_entrada<=${saida}::date RETURNING id`;
     if(!r.length)throw new ConflictException('Vínculo já encerrado, inexistente ou data anterior à entrada');
     await auditar(tx,user,'membros_celula',id,'EDITAR',{status:'Inativo',dataSaida:saida});return {ok:true};
   });}catch(e){return erroBanco(e);}
 }
}
