import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Papeis, type RequisicaoAutenticada } from '../auth/auth.guard';
import { CampistasService } from './campistas.service';
import { CelulasService } from './celulas.service';
import { MateriaisService } from './materiais.service';
import { filtroBusca, idRota } from './util';

@Papeis('ADMIN_GERAL')
@Controller('gestao')
export class GestaoController {
 constructor(private readonly camp:CampistasService,private readonly cel:CelulasService,private readonly mat:MateriaisService){}
 @Get('pessoas') pessoas(@Query('busca') b?:string){return this.camp.pessoas(filtroBusca(b));}
 @Get('eventos') eventos(){return this.camp.eventos();}
 @Get('campistas') campistas(@Query('eventoId') id:string){return this.camp.listar(idRota(id));}
 @Post('campistas') criarCamp(@Body() b:unknown,@Req() r:RequisicaoAutenticada){return this.camp.criar(b,r.usuario);}
 @Patch('campistas/:id') editarCamp(@Param('id') id:string,@Body() b:unknown,@Req() r:RequisicaoAutenticada){return this.camp.editar(idRota(id),b,r.usuario);}
 @Delete('campistas/:id') deletarCamp(@Param('id') id:string,@Req() r:RequisicaoAutenticada){return this.camp.remover(idRota(id),r.usuario);}
 @Get('celulas') celulas(){return this.cel.listar();}
 @Post('celulas') criarCel(@Body() b:unknown,@Req() r:RequisicaoAutenticada){return this.cel.criar(b,r.usuario);}
 @Patch('celulas/:id') editarCel(@Param('id') id:string,@Body() b:unknown,@Req() r:RequisicaoAutenticada){return this.cel.editar(idRota(id),b,r.usuario);}
 @Delete('celulas/:id') deletarCel(@Param('id') id:string,@Req() r:RequisicaoAutenticada){return this.cel.remover(idRota(id),r.usuario);}
 @Get('celulas/:id/membros') membros(@Param('id') id:string){return this.cel.membros(idRota(id));}
 @Post('membros-celula') adicionarMembro(@Body() b:unknown,@Req() r:RequisicaoAutenticada){return this.cel.adicionarMembro(b,r.usuario);}
 @Patch('membros-celula/:id/encerrar') encerrarMembro(@Param('id') id:string,@Body() b:unknown,@Req() r:RequisicaoAutenticada){return this.cel.encerrarMembro(idRota(id),b,r.usuario);}
 @Get('materiais') materiais(){return this.mat.listar();}
 @Post('materiais') criarMat(@Body() b:unknown,@Req() r:RequisicaoAutenticada){return this.mat.criar(b,r.usuario);}
 @Patch('materiais/:id') editarMat(@Param('id') id:string,@Body() b:unknown,@Req() r:RequisicaoAutenticada){return this.mat.editar(idRota(id),b,r.usuario);}
 @Delete('materiais/:id') deletarMat(@Param('id') id:string,@Req() r:RequisicaoAutenticada){return this.mat.remover(idRota(id),r.usuario);}
 @Get('materiais/:id/movimentacoes') movimentos(@Param('id') id:string){return this.mat.movimentacoes(idRota(id));}
 @Post('movimentacoes-material') movimentar(@Body() b:unknown,@Req() r:RequisicaoAutenticada){return this.mat.movimentar(b,r.usuario);}
}
