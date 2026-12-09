import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { Request, Response, NextFunction } from 'express';
import { AppModule } from './app.module';

const ORIGENS = [
  'http://127.0.0.1:5173', 'http://localhost:5173',
  'http://127.0.0.1:5174', 'http://localhost:5174',
  ...(process.env.FRONTEND_ORIGIN ? [process.env.FRONTEND_ORIGIN.trim().replace(/\/$/, '')] : []),
];

async function iniciar(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableCors({ origin: ORIGENS, methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'], credentials: true, allowedHeaders: ['Content-Type', 'X-ChamaFe-Request'] });
  // Complementa SameSite contra CSRF: mutações devem ter header não simples.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const origem = req.headers.origin;
      if ((origem && !ORIGENS.includes(origem)) || req.headers['x-chamafe-request'] !== '1') {
        res.status(403).json({ message: 'Origem ou cabeçalho de segurança não autorizado' });
        return;
      }
    }
    next();
  });
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? process.env.API_PORT ?? '3001');
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('API_PORT inválida');
  await app.listen(port, process.env.PORT ? '0.0.0.0' : '127.0.0.1');
  console.log(`ChamaFé API com login: http://127.0.0.1:${port}/api/health`);
}
void iniciar().catch((erro: unknown) => { console.error('Não foi possível iniciar a API:', erro); process.exitCode=1; });
