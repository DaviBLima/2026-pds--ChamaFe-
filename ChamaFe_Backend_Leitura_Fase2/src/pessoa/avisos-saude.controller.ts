import { BadRequestException, Controller, Get, Header, Param, Query, Req } from '@nestjs/common';
import { Papeis, type RequisicaoAutenticada } from '../auth/auth.guard';
import { PerfilSaudeService } from './perfil-saude.service';

function parseId(id:string): number {
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id)>2147483647)
    throw new BadRequestException('Identificador inválido.');
  return Number(id);
}
@Papeis('ADMIN_GERAL','COORDENADOR')
@Controller('gestao/saude')
export class AvisosSaudeController {
  constructor(private readonly servico:PerfilSaudeService) {}
  @Get('avisos') @Header('Cache-Control','no-store')
  resumo(@Req() req:RequisicaoAutenticada){ return this.servico.avisos(req.usuario); }
  @Get('eventos/:eventoId/avisos') @Header('Cache-Control','no-store')
  participantes(@Req() req:RequisicaoAutenticada,@Param('eventoId') id:string){
    return this.servico.pessoasComAvisos(req.usuario,parseId(id));
  }
  @Get('eventos/:eventoId/pessoas/:pessoaId') @Header('Cache-Control','no-store')
  detalhes(@Req() req:RequisicaoAutenticada,@Param('eventoId') eventoId:string,
    @Param('pessoaId') pessoaId:string,@Query('finalidade') finalidade:string){
    return this.servico.detalhesEvento(req.usuario,parseId(eventoId),parseId(pessoaId),finalidade);
  }
}
