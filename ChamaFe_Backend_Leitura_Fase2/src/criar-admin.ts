import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';
import { emailNormalizado, gerarHashSenha, validarSenhaNova } from './auth/seguranca';

async function main() {
  const email = emailNormalizado(process.env.CHAMAFE_ADMIN_EMAIL);
  const senha = validarSenhaNova(process.env.CHAMAFE_ADMIN_SENHA);
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL ausente em .env');
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    const ja = await db.$queryRaw<Array<{ total: number }>>`
      SELECT count(*)::integer AS total FROM usuarios WHERE papel='ADMIN_GERAL'
    `;
    if ((ja[0]?.total ?? 0) > 0) throw new Error('Já existe um administrador. Use-o para criar outras contas.');
    const hash = await gerarHashSenha(senha);
    await db.$executeRaw`
      INSERT INTO usuarios(email,senha_hash,papel) VALUES (${email},${hash},'ADMIN_GERAL')
    `;
    console.log('Administrador inicial criado:', email);
  } finally { await db.$disconnect(); }
}
void main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : 'Falha ao criar admin'); process.exitCode=1; });
