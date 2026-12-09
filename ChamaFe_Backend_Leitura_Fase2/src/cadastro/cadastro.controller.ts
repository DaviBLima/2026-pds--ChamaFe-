import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Papeis, type RequisicaoAutenticada } from '../auth/auth.guard';
import { CadastroService } from './cadastro.service';

function id(valor: string): number {
  if (!/^[1-9]\d*$/.test(valor)) throw new BadRequestException('Identificador inválido');
  const n = Number(valor);
  if (!Number.isSafeInteger(n) || n > 2147483647) throw new BadRequestException('Identificador inválido');
  return n;
}
function limite(valor?: string): number {
  if (valor === undefined) return 100;
  const n = id(valor);
  if (n > 200) throw new BadRequestException('Limite máximo: 200');
  return n;
}

@Papeis('ADMIN_GERAL')
@Controller('cadastro')
export class CadastroController {
  constructor(private readonly cadastro: CadastroService) {}

  @Get('resumo') resumo() { return this.cadastro.resumo(); }

  @Get('pessoas') pessoas(@Query('busca') busca?: string, @Query('limite') numero?: string) {
    const pesquisa = (busca ?? '').trim();
    if (pesquisa.length > 100) throw new BadRequestException('Pesquisa muito longa');
    return this.cadastro.listarPessoas(pesquisa, limite(numero));
  }
  @Get('pessoas/:id') pessoa(@Param('id') codigo: string) { return this.cadastro.detalharPessoa(id(codigo)); }
  @Post('pessoas') criarPessoa(@Body() corpo: unknown, @Req() req: RequisicaoAutenticada) { return this.cadastro.criarPessoa(corpo, req.usuario.id); }
  @Patch('pessoas/:id') editarPessoa(@Param('id') codigo: string, @Body() corpo: unknown, @Req() req: RequisicaoAutenticada) { return this.cadastro.editarPessoa(id(codigo), corpo, req.usuario.id); }
  @Delete('pessoas/:id') excluirPessoa(@Param('id') codigo: string, @Req() req: RequisicaoAutenticada) { return this.cadastro.excluirPessoa(id(codigo), req.usuario.id); }

  @Get('eventos') eventos(@Query('limite') numero?: string) { return this.cadastro.listarEventos(limite(numero)); }
  @Post('eventos') criarEvento(@Body() corpo: unknown, @Req() req: RequisicaoAutenticada) { return this.cadastro.criarEvento(corpo, req.usuario.id); }
  @Patch('eventos/:id') editarEvento(@Param('id') codigo: string, @Body() corpo: unknown, @Req() req: RequisicaoAutenticada) { return this.cadastro.editarEvento(id(codigo), corpo, req.usuario.id); }
  @Delete('eventos/:id') excluirEvento(@Param('id') codigo: string, @Req() req: RequisicaoAutenticada) { return this.cadastro.excluirEvento(id(codigo), req.usuario.id); }

  @Get('servos') servos(@Query('limite') numero?: string) { return this.cadastro.listarServos(limite(numero)); }
  @Post('servos') criarServo(@Body() corpo: unknown, @Req() req: RequisicaoAutenticada) { return this.cadastro.criarServo(corpo, req.usuario.id); }
  @Delete('servos/:id') excluirServo(@Param('id') codigo: string, @Req() req: RequisicaoAutenticada) { return this.cadastro.excluirServo(id(codigo), req.usuario.id); }

  @Get('auditoria') auditoria(@Query('limite') numero?: string) { return this.cadastro.auditoria(limite(numero)); }
}
