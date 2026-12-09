import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Papeis, type RequisicaoAutenticada } from '../auth/auth.guard';
import { EvolucaoService } from './evolucao.service';

@Controller('evolucao')
export class EvolucaoController {
 constructor(private readonly svc:EvolucaoService){}
 @Get('areas') areas(){return this.svc.areas();}
 @Get('meu-historico') historico(@Req() r:RequisicaoAutenticada){return this.svc.historico(r.usuario);}
 @Papeis('ADMIN_GERAL','COORDENADOR') @Get('areas-coordenadas') areasCoordenadas(@Req() r:RequisicaoAutenticada){return this.svc.atribuicoesAreas(r.usuario);}
 @Papeis('ADMIN_GERAL') @Post('areas-coordenadas') conceder(@Req() r:RequisicaoAutenticada,@Body() b:unknown){return this.svc.concederArea(r.usuario,b);}
 @Papeis('ADMIN_GERAL') @Delete('areas-coordenadas/:usuarioId/:areaId') revogar(@Req() r:RequisicaoAutenticada,@Param('usuarioId') u:string,@Param('areaId') a:string){return this.svc.revogarArea(r.usuario,u,a);}
 @Papeis('ADMIN_GERAL','COORDENADOR') @Get('reciclagem/inscritos') inscritos(@Req() r:RequisicaoAutenticada,@Query('eventoId') id:string){return this.svc.inscritosReciclagem(r.usuario,id);}
 @Papeis('ADMIN_GERAL','COORDENADOR') @Post('reciclagem/presenca') presenca(@Req() r:RequisicaoAutenticada,@Body() b:unknown){return this.svc.presencaReciclagem(r.usuario,b);}
 @Papeis('ADMIN_GERAL','COORDENADOR') @Post('campistas/presenca') presencaCampista(@Req() r:RequisicaoAutenticada,@Body() b:unknown){return this.svc.presencaCampista(r.usuario,b);}
 @Papeis('ADMIN_GERAL','COORDENADOR') @Get('relatorios/preferencias') preferencias(@Req() r:RequisicaoAutenticada){return this.svc.relatorioPreferencias(r.usuario);}
 @Papeis('ADMIN_GERAL','COORDENADOR') @Get('relatorios/participacoes') participacoes(@Req() r:RequisicaoAutenticada){return this.svc.relatorioParticipacoes(r.usuario);}
}
