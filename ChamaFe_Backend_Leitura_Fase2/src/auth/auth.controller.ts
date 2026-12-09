import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { Publico, type RequisicaoAutenticada } from './auth.guard';
import { COOKIE, TEMPO_SESSAO_MS } from './seguranca';

const cookieOpts = {
  httpOnly: true, sameSite: 'strict' as const,
  secure: process.env.NODE_ENV === 'production', path: '/api',
};

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Publico()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: { email?: unknown; senha?: unknown },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const login = await this.auth.entrar(body?.email, body?.senha, req.ip ?? 'desconhecido');
    res.cookie(COOKIE, login.token, { ...cookieOpts, maxAge: TEMPO_SESSAO_MS });
    return { usuario: await this.auth.informacoes(login.usuario) };
  }

  @Get('me')
  async me(@Req() req: RequisicaoAutenticada) {
    return { usuario: await this.auth.informacoes(req.usuario) };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: RequisicaoAutenticada, @Res({ passthrough: true }) res: Response) {
    await this.auth.sair(req);
    res.clearCookie(COOKIE, cookieOpts);
    return { ok: true };
  }
}
