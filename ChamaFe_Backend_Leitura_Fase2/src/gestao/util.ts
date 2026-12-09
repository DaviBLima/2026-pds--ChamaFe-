import { BadRequestException, ConflictException, HttpException, InternalServerErrorException } from '@nestjs/common';
import type { UsuarioSessao } from '../auth/auth.guard';
import { PrismaService } from '../prisma.service';

export function registro(body: unknown, chaves: string[]): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequestException('Corpo JSON inválido');
  const o = body as Record<string, unknown>;
  if (Object.keys(o).some(k => !chaves.includes(k))) throw new BadRequestException('Há campos não permitidos');
  return o;
}
export function int(v: unknown, nome: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 2147483647) throw new BadRequestException(`${nome}: inteiro positivo obrigatório`);
  return v;
}
export function texto(v: unknown, nome: string, min=1, max=160): string {
  if (typeof v !== 'string' || v.trim().length < min || v.trim().length > max) throw new BadRequestException(`${nome}: tamanho permitido ${min}–${max}`);
  return v.trim();
}
export function opcional(v: unknown, nome: string, max=160): string {
  if (v === undefined || v === null || v === '') return '';
  return texto(v,nome,0,max);
}
export function escolha(v: unknown, nome: string, valores: string[]): string {
  if (typeof v !== 'string' || !valores.includes(v)) throw new BadRequestException(`${nome}: valor inválido`);
  return v;
}
export function dataISO(v: unknown, nome: string): string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
      !Number.isFinite(Date.parse(v+'T00:00:00Z')) || new Date(v+'T00:00:00Z').toISOString().slice(0,10) !== v) throw new BadRequestException(`${nome}: use AAAA-MM-DD`);
  return v;
}
export function decimal(v: unknown, nome: string, permitirZero=false): string {
  const s = typeof v === 'number' && Number.isFinite(v) ? String(v) : v;
  if (typeof s !== 'string' || !/^\d{1,10}(?:\.\d{1,2})?$/.test(s)) throw new BadRequestException(`${nome}: até dez dígitos e duas casas decimais`);
  const n = Number(s);
  if (!Number.isFinite(n) || (permitirZero ? n < 0 : n <= 0)) throw new BadRequestException(`${nome}: quantidade inválida`);
  return s;
}
export function idRota(s: string): number {
  const n=Number(s); if (!/^[1-9]\d*$/.test(s) || !Number.isSafeInteger(n) || n>2147483647) throw new BadRequestException('Identificador inválido');
  return n;
}
export function filtroBusca(s: unknown): string {
  if (s === undefined) return '';
  if (typeof s !== 'string' || s.length>100) throw new BadRequestException('Busca inválida');
  return s.trim();
}
export function erroBanco(e: unknown): never {
  if (e instanceof HttpException) throw e;
  const v=e as {code?:string;meta?:{code?:string;message?:string};cause?:{code?:string}};
  const c=[v?.code,v?.meta?.code,v?.cause?.code];
  const m=String(v?.meta?.message ?? '');
  if (c.some(x=>['P2002','23505'].includes(x??'')) || /duplicate key|unique constraint/i.test(m)) throw new ConflictException('Cadastro duplicado ou pessoa já vinculada');
  if (c.some(x=>['P2003','23503'].includes(x??'')) || /foreign key/i.test(m)) throw new ConflictException('Registro possui vínculos ou referência inválida');
  if (/Estoque insuficiente|Movimentações são imutáveis/i.test(m)) throw new ConflictException('Saldo insuficiente ou movimentação imutável');
  if (/limite é inferior/i.test(m)) throw new ConflictException('Limite de participantes inferior ao número de aprovados');
  if (c.some(x=>['23514','P2004'].includes(x??''))) throw new BadRequestException('Dados não atendem às regras do banco');
  throw new InternalServerErrorException('Operação não realizada. Confira o log do servidor, sem divulgar dados pessoais.');
}
export async function auditar(
  tx: { $executeRaw: PrismaService['$executeRaw'] },
  usuario: UsuarioSessao, entidade: string, id: number, acao: 'CRIAR'|'EDITAR'|'EXCLUIR', dados: Record<string, unknown>={}
): Promise<void> {
  await tx.$executeRaw`INSERT INTO auditoria_operacoes(usuario_id,entidade,entidade_id,acao,resumo)
    VALUES (${usuario.id},${entidade},${id},${acao},${JSON.stringify(dados)}::jsonb)`;
}
