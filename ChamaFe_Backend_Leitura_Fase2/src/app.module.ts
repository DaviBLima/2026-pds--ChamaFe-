import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { DadosController } from './dados.controller';
import { DadosService } from './dados.service';
import { PrismaService } from './prisma.service';
import { AutenticacaoGuard } from './auth/auth.guard';
import { AuthController } from './auth/auth.controller';
import { CadastroPublicoController } from './auth/cadastro-publico.controller';
import { AuthService } from './auth/auth.service';
import { AdminController } from './admin/admin.controller';
import { PessoaController } from './pessoa/pessoa.controller';
import { CadastroController } from './cadastro/cadastro.controller';
import { CadastroService } from './cadastro/cadastro.service';
import { OperacaoController } from './operacao/operacao.controller';
import { OperacaoService } from './operacao/operacao.service';
import { GestaoController } from './gestao/gestao.controller';
import { RelatoriosController } from './gestao/relatorios.controller';
import { CampistasService } from './gestao/campistas.service';
import { CelulasService } from './gestao/celulas.service';
import { MateriaisService } from './gestao/materiais.service';
import { RelatoriosService } from './gestao/relatorios.service';
import { AutoatendimentoController } from './pessoa/autoatendimento.controller';
import { PerfilSaudeController } from './pessoa/perfil-saude.controller';
import { AvisosSaudeController } from './pessoa/avisos-saude.controller'; // CHAMAFE_CUIDADOS_30
import { AutoatendimentoService } from './pessoa/autoatendimento.service';
import { PerfilSaudeService } from './pessoa/perfil-saude.service';
import { ContaController } from './conta/conta.controller';
import { ContaService } from './conta/conta.service';
import { EvolucaoController } from './evolucao/evolucao.controller';
import { EvolucaoService } from './evolucao/evolucao.service';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [DadosController, AuthController, CadastroPublicoController, AdminController, PessoaController, CadastroController, OperacaoController, GestaoController, RelatoriosController, AutoatendimentoController, PerfilSaudeController, AvisosSaudeController, ContaController, EvolucaoController],
  providers: [PrismaService, DadosService, AuthService, CadastroService, OperacaoService, CampistasService, CelulasService, MateriaisService, RelatoriosService, AutoatendimentoService, PerfilSaudeService, ContaService, EvolucaoService, { provide: APP_GUARD, useClass: AutenticacaoGuard }],
})
export class AppModule {}
