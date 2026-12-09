import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: ConfigService) {
    const connectionString = config.getOrThrow<string>('DATABASE_URL');
    const adapter = new PrismaPg({ connectionString });
    super({ adapter });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();

    try {
      const [info] = await this.$queryRaw<Array<{
        banco: string;
        esquema: string;
        caminho: string;
        tabela_publica: boolean;
        tabela_visivel: boolean;
      }>>`
        SELECT
          current_database() AS banco,
          current_schema() AS esquema,
          current_setting('search_path') AS caminho,
          to_regclass('public.versoes_banco') IS NOT NULL AS tabela_publica,
          to_regclass('versoes_banco') IS NOT NULL AS tabela_visivel
      `;
      console.log('[CHAMAFE_DIAGNOSTICO_BANCO]', JSON.stringify(info));
    } catch (erro) {
      console.error('[CHAMAFE_DIAGNOSTICO_BANCO] Falha na consulta');
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
