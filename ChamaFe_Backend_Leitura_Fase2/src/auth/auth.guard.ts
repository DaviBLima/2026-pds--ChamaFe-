import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../prisma.service';
import { extrairCookie, resumirToken } from './seguranca';

export type Papel = 'ADMIN_GERAL' | 'COORDENADOR' | 'PESSOA';
export type UsuarioSessao = { id: number; email: string; papel: Papel; pessoaId: number | null };
export type RequisicaoAutenticada = Request & { usuario: UsuarioSessao; tokenHash: string };

export const Publico = () => SetMetadata('chamafe_publico', true);
export const Papeis = (...papeis: Papel[]) => SetMetadata('chamafe_papeis', papeis);

@Injectable()
export class AutenticacaoGuard implements CanActivate {
  constructor(private readonly db: PrismaService, private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const publico = this.reflector.getAllAndOverride<boolean>('chamafe_publico', [context.getHandler(), context.getClass()]);
    if (publico) return true;

    const req = context.switchToHttp().getRequest<RequisicaoAutenticada>();
    const token = extrairCookie(req.headers.cookie);
    if (!token) throw new UnauthorizedException('Entre na sua conta');
    const tokenHash = resumirToken(token);
    const usuarios = await this.db.$queryRaw<Array<{
      id: number; email: string; papel: Papel; pessoa_id: number | null;
    }>>`
      SELECT u.id, u.email, u.papel, u.pessoa_id
      FROM sessoes_usuarios s JOIN usuarios u ON u.id=s.usuario_id
      WHERE s.token_hash=${tokenHash} AND s.revogada_em IS NULL
        AND s.expira_em > now() AND u.ativo=TRUE
      LIMIT 1
    `;
    const usuario = usuarios[0];
    if (!usuario) throw new UnauthorizedException('Sessão expirada ou revogada');
    req.usuario = { id: usuario.id, email: usuario.email, papel: usuario.papel, pessoaId: usuario.pessoa_id };
    req.tokenHash = tokenHash;
    const permitidos = this.reflector.getAllAndOverride<Papel[]>('chamafe_papeis', [context.getHandler(), context.getClass()]);
    if (permitidos && !permitidos.includes(usuario.papel)) throw new ForbiddenException('Sem permissão para esta operação');
    return true;
  }
}
