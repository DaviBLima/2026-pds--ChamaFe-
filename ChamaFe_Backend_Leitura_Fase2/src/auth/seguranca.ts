import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
export const TEMPO_SESSAO_MS = 8 * 60 * 60 * 1000;
export const COOKIE = 'chamafe_sid';

export function emailNormalizado(valor: unknown): string {
  if (typeof valor !== 'string') throw new Error('E-mail inválido');
  const email = valor.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('E-mail inválido');
  }
  return email;
}

export function validarSenhaNova(valor: unknown): string {
  if (typeof valor !== 'string' || valor.length < 12 || valor.length > 128 || !/\S/.test(valor)) {
    throw new Error('A senha deve ter entre 12 e 128 caracteres');
  }
  return valor;
}

export async function gerarHashSenha(senha: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const hash = (await scrypt(senha, Buffer.from(salt, 'hex'), 64)) as Buffer;
  return `scrypt:${salt}:${hash.toString('hex')}`;
}

export async function conferirSenha(senha: string, armazenada: string): Promise<boolean> {
  const partes = armazenada.split(':');
  if (partes.length !== 3 || partes[0] !== 'scrypt' || !/^[a-f0-9]{32}$/.test(partes[1]) || !/^[a-f0-9]{128}$/.test(partes[2])) return false;
  const teste = (await scrypt(senha, Buffer.from(partes[1], 'hex'), 64)) as Buffer;
  return timingSafeEqual(teste, Buffer.from(partes[2], 'hex'));
}

// Mesmo quando um e-mail não existe, efetua a comparação com hash fictício.
const HASH_FICTICIO = `scrypt:${'a'.repeat(32)}:${'b'.repeat(128)}`;
export async function senhaCorretaOuFicticia(senha: string, hash: string | null): Promise<boolean> {
  const confere = await conferirSenha(senha, hash ?? HASH_FICTICIO);
  return hash !== null && confere;
}

export function criarToken(): string { return randomBytes(32).toString('base64url'); }
export function resumirToken(token: string): string { return createHash('sha256').update(token).digest('hex'); }

export function extrairCookie(cabecalho: string | undefined): string | null {
  if (!cabecalho) return null;
  const parte = cabecalho.split(';').map((x) => x.trim()).find((x) => x.startsWith(`${COOKIE}=`));
  if (!parte) return null;
  const valor = parte.slice(COOKIE.length + 1);
  return /^[A-Za-z0-9_-]{43}$/.test(valor) ? valor : null;
}
