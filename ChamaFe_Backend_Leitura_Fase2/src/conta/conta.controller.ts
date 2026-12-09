import { Body, Controller, Patch, Req } from '@nestjs/common';
import { ContaService } from './conta.service';
import type { RequisicaoAutenticada } from '../auth/auth.guard';

// Não tem @Publico: o guard global exige sessão válida para TODOS os perfis.
@Controller('conta')
export class ContaController {
  constructor(private readonly conta: ContaService) {}

  @Patch('senha') alterarSenha(@Req() req: RequisicaoAutenticada, @Body() body: unknown) {
    return this.conta.alterarSenha(req, body);
  }
}
