import {
  BadRequestException, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { RequisicaoAutenticada } from '../auth/auth.guard';
import { conferirSenha, gerarHashSenha, validarSenhaNova } from '../auth/seguranca';

@Injectable()
export class ContaService {
  constructor(private readonly db: PrismaService) {}

  async alterarSenha(req: RequisicaoAutenticada, corpo: unknown) {
    if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo))
      throw new BadRequestException('Informe a senha atual e a nova senha');
    const o = corpo as Record<string, unknown>;
    const campos = Object.keys(o);
    if (campos.length !== 2 || campos.some(c => !['senhaAtual','senhaNova'].includes(c)))
      throw new BadRequestException('Campos não permitidos');
    if (typeof o.senhaAtual !== 'string' || !o.senhaAtual || o.senhaAtual.length > 128)
      throw new BadRequestException('Senha atual inválida');
    let nova: string;
    try { nova = validarSenhaNova(o.senhaNova); }
    catch (e) { throw new BadRequestException(e instanceof Error ? e.message : 'Senha inválida'); }
    if (nova === o.senhaAtual) throw new BadRequestException('A senha nova deve ser diferente da atual');
    await this.db.$transaction(async tx => {
      const rows = await tx.$queryRaw<Array<{ senha_hash: string }>>`
        SELECT senha_hash FROM usuarios WHERE id=${req.usuario.id} AND ativo=TRUE FOR UPDATE`;
      if (!rows.length || !(await conferirSenha(o.senhaAtual as string, rows[0].senha_hash)))
        throw new UnauthorizedException('Senha atual incorreta');
      const hash = await gerarHashSenha(nova);
      await tx.$executeRaw`
        UPDATE usuarios SET senha_hash=${hash},atualizado_em=now() WHERE id=${req.usuario.id}`;
      // A sessão atual permanece ativa; demais sessões deixam de funcionar.
      await tx.$executeRaw`
        UPDATE sessoes_usuarios SET revogada_em=now()
        WHERE usuario_id=${req.usuario.id} AND token_hash<>${req.tokenHash} AND revogada_em IS NULL`;
    });
    return { ok: true, outrasSessoesRevogadas: true };
  }
}
