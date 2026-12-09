import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { Papeis, type RequisicaoAutenticada } from '../auth/auth.guard';
import { AutoatendimentoService } from './autoatendimento.service';

@Papeis('PESSOA')
@Controller('pessoa/auto')
export class AutoatendimentoController {
  constructor(private readonly auto: AutoatendimentoService) {}

  @Get('perfil') perfil(@Req() req: RequisicaoAutenticada) {
    return this.auto.perfil(req.usuario);
  }
  @Patch('perfil') atualizar(@Req() req: RequisicaoAutenticada, @Body() body: unknown) {
    return this.auto.atualizarContato(req.usuario, body);
  }
  @Get('eventos') eventos() { return this.auto.eventos(); }
  @Get('inscricoes') inscricoes(@Req() req: RequisicaoAutenticada) {
    return this.auto.inscricoes(req.usuario);
  }
  @Post('inscricoes') solicitar(@Req() req: RequisicaoAutenticada, @Body() body: unknown) {
    return this.auto.solicitarInscricao(req.usuario, body);
  }
  @Delete('inscricoes/:id') cancelar(@Req() req: RequisicaoAutenticada, @Param('id') id: string) {
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id)>2147483647) {
      // Id jamais é interpolado em SQL; rejeita identificadores não numéricos.
      throw new BadRequestException('Identificador de inscrição inválido');
    }
    return this.auto.cancelarInscricao(req.usuario, Number(id));
  }
}
