import { Controller, Get, NotFoundException, Req } from '@nestjs/common';
import { Papeis, type RequisicaoAutenticada } from '../auth/auth.guard';
import { PrismaService } from '../prisma.service';

@Papeis('PESSOA')
@Controller('pessoa')
export class PessoaController {
  constructor(private readonly db: PrismaService) {}
  @Get('me')
  async perfil(@Req() req: RequisicaoAutenticada) {
    const pessoaId = req.usuario.pessoaId;
    if (!pessoaId) throw new NotFoundException('Esta conta ainda não tem cadastro de pessoa');
    const rows = await this.db.$queryRaw<Array<{ id: number; nome: string; email: string | null; telefone: string | null }>>`
      SELECT id, nome, email, telefone FROM pessoas WHERE id=${pessoaId} LIMIT 1
    `;
    if (!rows.length) throw new NotFoundException('Cadastro de pessoa não encontrado');
    return rows[0];
  }
}
