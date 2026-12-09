import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { UsuarioSessao } from '../auth/auth.guard';
import { auditar, dataISO, decimal, escolha, erroBanco, int, opcional, registro, texto } from './util';

@Injectable()
export class MateriaisService {
 constructor(private readonly db:PrismaService){}
 listar(){return this.db.$queryRaw<Array<{id:number;nome:string;categoria:string;unidade:string;estoque_minimo:string;saldo:string}>>`
   SELECT m.id,m.nome,m.categoria,m.unidade,m.estoque_minimo,e.saldo
   FROM materiais m JOIN vw_estoque_materiais e ON e.material_id=m.id ORDER BY m.nome,m.id LIMIT 500`;
 }
 movimentacoes(id:number){return this.db.$queryRaw<Array<{id:number;tipo:string;quantidade:string;data:Date;observacao:string}>>`
   SELECT id,tipo,quantidade,data,observacao FROM movimentacoes_material WHERE material_id=${id}
   ORDER BY data DESC,id DESC LIMIT 150`;
 }
 private dados(body:unknown){const o=registro(body,['nome','categoria','unidade','estoqueMinimo']);
   return {nome:texto(o.nome,'nome',2,160),categoria:texto(o.categoria,'categoria',1,100),unidade:texto(o.unidade,'unidade',1,40),minimo:decimal(o.estoqueMinimo,'estoqueMinimo',true)};
 }
 async criar(body:unknown,user:UsuarioSessao){const x=this.dados(body);
  try{return await this.db.$transaction(async tx=>{
    const r=await tx.$queryRaw<Array<{id:number}>>`INSERT INTO materiais(nome,categoria,unidade,estoque_minimo)
      VALUES(${x.nome},${x.categoria},${x.unidade},${x.minimo}::numeric) RETURNING id`;
    await auditar(tx,user,'materiais',r[0].id,'CRIAR',{});return {id:r[0].id};
  });}catch(e){return erroBanco(e);}
 }
 async editar(id:number,body:unknown,user:UsuarioSessao){const x=this.dados(body);
  try{return await this.db.$transaction(async tx=>{
    const r=await tx.$queryRaw<Array<{id:number}>>`UPDATE materiais SET nome=${x.nome},categoria=${x.categoria},unidade=${x.unidade},estoque_minimo=${x.minimo}::numeric WHERE id=${id} RETURNING id`;
    if(!r.length)throw new NotFoundException('Material não encontrado');
    await auditar(tx,user,'materiais',id,'EDITAR',{});return {ok:true};
  });}catch(e){return erroBanco(e);}
 }
 async remover(id:number,user:UsuarioSessao){try{return await this.db.$transaction(async tx=>{
    const r=await tx.$queryRaw<Array<{id:number}>>`DELETE FROM materiais WHERE id=${id} RETURNING id`;
    if(!r.length)throw new NotFoundException('Material não encontrado');
    await auditar(tx,user,'materiais',id,'EXCLUIR',{});return {ok:true};
  });}catch(e){return erroBanco(e);}}
 async movimentar(body:unknown,user:UsuarioSessao){
   const o=registro(body,['materialId','tipo','quantidade','data','observacao']);
   const materialId=int(o.materialId,'materialId');
   const tipo=escolha(o.tipo,'tipo',['Entrada','Saída']);
   const quantidade=decimal(o.quantidade,'quantidade');
   const data=dataISO(o.data,'data');
   const observacao=opcional(o.observacao,'observacao',300);
   try{return await this.db.$transaction(async tx=>{
     const dataPermitida=await tx.$queryRaw<Array<{permitido:boolean}>>`
       SELECT (${data}::date <= (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS permitido`;
     if (!dataPermitida[0]?.permitido) throw new BadRequestException('Movimentações futuras não são permitidas');
     const r=await tx.$queryRaw<Array<{id:number}>>`
       INSERT INTO movimentacoes_material(material_id,tipo,quantidade,data,observacao)
       VALUES(${materialId},${tipo},${quantidade}::numeric,${data}::date,${observacao}) RETURNING id`;
     await auditar(tx,user,'movimentacoes_material',r[0].id,'CRIAR',{materialId,tipo,quantidade});
     return {id:r[0].id};
   });}catch(e){return erroBanco(e);}
 }
}
