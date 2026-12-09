import { BadRequestException, Controller, Get, Param, Req } from '@nestjs/common'; // CHAMAFE_RELATORIOS_28
import { Papeis, type RequisicaoAutenticada } from '../auth/auth.guard';
import { RelatoriosService } from './relatorios.service';
@Papeis('ADMIN_GERAL','COORDENADOR')
@Controller('gestao/relatorios')
export class RelatoriosController {
 constructor(private readonly svc:RelatoriosService){}
 @Get('eventos') eventos(@Req() r:RequisicaoAutenticada){return this.svc.eventos(r.usuario);}
 @Get('pendencias-presenca') pendenciasPresenca(@Req() r:RequisicaoAutenticada){return this.svc.pendenciasPresenca(r.usuario);}

 // CHAMAFE_RELATORIOS_28: rota read-only para participantes do evento autorizado.
 @Get('eventos/:eventoId/inscricoes') inscricoes(@Req() r:RequisicaoAutenticada,@Param('eventoId') id:string){
  if(!/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(Number(id))||Number(id)>2147483647)
   throw new BadRequestException('Identificador do evento inválido');
  return this.svc.inscricoesEvento(r.usuario,Number(id));
 }
 @Get('resumo') resumo(@Req() r:RequisicaoAutenticada){return this.svc.resumo(r.usuario);}
}
