import { BadRequestException, Controller, Get, Query, Req } from '@nestjs/common';
import { DadosService } from './dados.service';
import { Papeis, Publico, type RequisicaoAutenticada } from './auth/auth.guard';

function inteiroOpcional(valor: string | undefined, campo: string): number | null {
  if (valor === undefined) return null;
  if (!/^[1-9]\d*$/.test(valor)) throw new BadRequestException(`${campo} deve ser inteiro positivo`);
  const numero = Number(valor);
  if (!Number.isSafeInteger(numero)) throw new BadRequestException(`${campo} fora do intervalo permitido`);
  return numero;
}
function limiteOuPadrao(valor: string | undefined): number {
  const numero = inteiroOpcional(valor, 'limite');
  if (numero === null) return 100;
  if (numero > 200) throw new BadRequestException('limite máximo: 200');
  return numero;
}
@Controller()
export class DadosController {
  constructor(private readonly dados: DadosService) {}
  @Publico()
  @Get('health') health() { return this.dados.health(); }
  @Get('tipos-evento') tipos() { return this.dados.tipos(); }
  @Get('eventos') eventos(@Req() req: RequisicaoAutenticada, @Query('limite') limite?: string) {
    return this.dados.eventos(limiteOuPadrao(limite), req.usuario);
  }
  @Papeis('ADMIN_GERAL','COORDENADOR')
  @Get('servos/aptidao') aptidao(@Req() req: RequisicaoAutenticada, @Query('limite') limite?: string) {
    return this.dados.aptidao(limiteOuPadrao(limite), req.usuario);
  }
  @Papeis('ADMIN_GERAL','COORDENADOR')
  @Get('experiencias/ranking') ranking(
    @Req() req: RequisicaoAutenticada,
    @Query('tipoEventoId') tipoEventoId?: string,
    @Query('limite') limite?: string,
  ) { return this.dados.ranking(inteiroOpcional(tipoEventoId,'tipoEventoId'),limiteOuPadrao(limite),req.usuario); }
  @Papeis('ADMIN_GERAL','COORDENADOR')
  @Get('equipes/escalas') escalas(
    @Req() req: RequisicaoAutenticada,
    @Query('eventoId') eventoId?: string,
    @Query('limite') limite?: string,
  ) { return this.dados.escalas(inteiroOpcional(eventoId,'eventoId'),limiteOuPadrao(limite),req.usuario); }
}
