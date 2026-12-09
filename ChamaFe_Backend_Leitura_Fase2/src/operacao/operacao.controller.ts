import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Papeis, type RequisicaoAutenticada } from '../auth/auth.guard';
import { OperacaoService } from './operacao.service';

function id(v: string | undefined, campo: string): number {
  if (!v || !/^[1-9]\d*$/.test(v) || Number(v) > 2147483647 || !Number.isSafeInteger(Number(v)))
    throw new BadRequestException(`${campo} inválido`);
  return Number(v);
}
@Papeis('ADMIN_GERAL', 'COORDENADOR')
@Controller('operacao')
export class OperacaoController {
  constructor(private readonly svc: OperacaoService) {}
  @Get('eventos') eventos(@Req() req: RequisicaoAutenticada) { return this.svc.eventos(req.usuario); }
  @Get('servos') servos(@Query('busca') busca?: string) {
    if (typeof busca === 'string' && busca.length > 100) throw new BadRequestException('Busca muito longa');
    return this.svc.servos((busca ?? '').trim());
  }
  @Get('escalas') escalas(@Query('eventoId') e: string, @Req() req: RequisicaoAutenticada) { return this.svc.escalas(id(e, 'eventoId'), req.usuario); }
  @Post('escalas') criarEscala(@Body() body: unknown, @Req() req: RequisicaoAutenticada) { return this.svc.criarEscala(body, req.usuario); }
  @Delete('escalas/:id') removerEscala(@Param('id') n: string, @Req() req: RequisicaoAutenticada) { return this.svc.removerEscala(id(n,'id'), req.usuario); }
  @Get('autorizacoes') autorizacoes(@Query('eventoId') e: string, @Req() req: RequisicaoAutenticada) { return this.svc.autorizacoes(id(e,'eventoId'), req.usuario); }
  @Post('autorizacoes') autorizar(@Body() body: unknown, @Req() req: RequisicaoAutenticada) { return this.svc.autorizar(body, req.usuario); }
  @Delete('autorizacoes/:id') removerAutorizacao(@Param('id') n: string, @Req() req: RequisicaoAutenticada) { return this.svc.removerAutorizacao(id(n,'id'), req.usuario); }
  @Get('presencas') presencas(@Query('eventoId') e: string, @Req() req: RequisicaoAutenticada) { return this.svc.presencas(id(e,'eventoId'), req.usuario); }
  @Post('presencas') presenca(@Body() body: unknown, @Req() req: RequisicaoAutenticada) { return this.svc.registrarPresenca(body, req.usuario); }
  @Patch('presencas/:id') corrigirPresenca(@Param('id') n: string, @Body() body: unknown, @Req() req: RequisicaoAutenticada) { return this.svc.corrigirPresenca(id(n,'id'), body, req.usuario); }
  @Get('conciliacao') conciliacao(@Query('eventoId') e: string, @Req() req: RequisicaoAutenticada) { return this.svc.conciliacao(id(e, 'eventoId'), req.usuario); }
  @Get('experiencias') experiencias(@Query('eventoId') e: string, @Req() req: RequisicaoAutenticada) { return this.svc.experiencias(id(e,'eventoId'), req.usuario); }
}
