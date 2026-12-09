import { Body, Controller, Delete, Get, Header, Patch, Req } from '@nestjs/common';
import { Papeis, type RequisicaoAutenticada } from '../auth/auth.guard';
import { PerfilSaudeService } from './perfil-saude.service';
@Papeis('PESSOA')
@Controller('pessoa/auto/saude')
export class PerfilSaudeController {
  constructor(private readonly servico: PerfilSaudeService) {}
  @Get() @Header('Cache-Control','no-store')
  consultar(@Req() req:RequisicaoAutenticada) { return this.servico.consultar(req.usuario); }
  @Get('acessos') @Header('Cache-Control','no-store')
  historico(@Req() req:RequisicaoAutenticada) { return this.servico.historicoAcessos(req.usuario); }
  @Patch() @Header('Cache-Control','no-store')
  salvar(@Req() req:RequisicaoAutenticada,@Body() dados:unknown) { return this.servico.salvar(req.usuario,dados); }
  @Delete('compartilhamento') @Header('Cache-Control','no-store')
  retirarAutorizacao(@Req() req:RequisicaoAutenticada){return this.servico.revogarCompartilhamento(req.usuario);}
  @Delete() @Header('Cache-Control','no-store')
  excluir(@Req() req:RequisicaoAutenticada) { return this.servico.excluir(req.usuario); }
}
