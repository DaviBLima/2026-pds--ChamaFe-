import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

export const ANOS_RETENCAO_RECICLAGEM = 5;

export const obterAnoAtual = () => new Date().getFullYear();

export const obterAnoMinimoReciclagem = () =>
  obterAnoAtual() - ANOS_RETENCAO_RECICLAGEM + 1;

export const TIPOS_EVENTO = [
  "Acampamento",
  "Retiro",
  "Formação",
  
  "Vigília",
  "Aviva Campos",
  "Encontro",
  "Celebração",
  "Festa / Confraternização",
  "Ação solidária",
  "Missão",
  "Peregrinação",
  "Reunião",
  "Outro",
] as const;

export type TipoEvento = (typeof TIPOS_EVENTO)[number] | "Reciclagem"; // somente legado

export const STATUS_EVENTO = [
  "Planejamento",
  "Inscrições abertas",
  "Em andamento",
  "Encerrado",
  "Cancelado",
] as const;

export type StatusEvento = (typeof STATUS_EVENTO)[number];

export type Pessoa = {
  id: number;
  nome: string;
  cpf: string;
  dataNascimento: string;
  telefone: string;
  email: string;
};

export type Evento = {
  id: number;
  nome: string;
  tipoEvento: TipoEvento;
  dataInicio: string;
  dataFim: string;
  limiteParticipantes: number;
  status: StatusEvento;
};

export type Campista = {
  id: number;
  pessoaId: number;
  eventoId: number;
  responsavel: string;
  historicoSaude: string;
  statusInscricao: "Aprovado" | "Lista de espera";
};

export type CampistaDetalhado = Campista & {
  nome: string;
  idade: number | null;
  telefone: string;
  cadastroCompleto: boolean;
};

export type Servo = {
  id: number;
  pessoaId: number;
};

export type ServoDetalhado = Servo & {
  nome: string;
  telefone: string;
  email: string;
};

// Registros novos sempre possuem eventoId.
// Registros anteriores à integração utilizam null.

export type RegistroReciclagem = {
  id: number;
  servoId: number;
  ano: number;
  participou: boolean;
  eventoId: number | null;
};

export type DadosRegistroReciclagem = {
  servoId: number;
  eventoId: number;
  participou: boolean;
};

export type RegistroExperiencia = {
  id: number;
  servoId: number;
  eventoId: number;
  funcao: string;
  confirmadoEm: string;
};

export type RecomendacaoExperiencia = {
  servoId: number;
  nome: string;
  totalExperiencias: number;
  ultimaParticipacao: string | null;
  apto: boolean;
  estreanteAutorizado: boolean;
  mentorEscalado: boolean;
  conflito: boolean;
  jaEscalado: boolean;
};

export type AutorizacaoInicial = {
  id: number;
  servoId: number;
  eventoId: number;
  mentorServoId: number;
  justificativa: string;
  autorizadoEm: string;
};

export type Escala = {
  id: number;
  servoId: number;
  eventoId: number;
  equipe: string;
};

export type Celula = {
  id: number;
  nome: string;
  lider: string;
  supervisor: string;
  regiao: string;
  status: "Ativa" | "Inativa";
};

export type MembroCelula = {
  id: number;
  pessoaId: number;
  celulaId: number;
  eventoOrigemId: number | null;
  dataEntrada: string;
  status: "Ativo" | "Inativo";
  dataSaida: string | null;
};

export type MembroCelulaDetalhado = MembroCelula & {
  nome: string;
  telefone: string;
  email: string;
};

export type Material = {
  id: number;
  nome: string;
  categoria: string;
  unidade: string;
  estoqueMinimo: number;
};

export type MovimentacaoMaterial = {
  id: number;
  materialId: number;
  tipo: "Entrada" | "Saída";
  quantidade: number;
  data: string;
  observacao: string;
};

export type ResultadoOperacao = {
  sucesso: boolean;
  mensagem: string;
};

export type ResultadoExclusao = ResultadoOperacao;

export type ChamaFeContextType = {
  pessoas: Pessoa[];
  adicionarPessoa: (
    dados: Omit<Pessoa, "id">
  ) => ResultadoOperacao;
  atualizarPessoa: (
    id: number,
    dados: Omit<Pessoa, "id">
  ) => ResultadoOperacao;
  excluirPessoa: (
    id: number
  ) => ResultadoExclusao;

  eventos: Evento[];
  adicionarEvento: (
    dados: Omit<Evento, "id">
  ) => ResultadoOperacao;
  atualizarEvento: (
    id: number,
    dados: Omit<Evento, "id">
  ) => ResultadoOperacao;
  excluirEvento: (
    id: number
  ) => ResultadoExclusao;

  campistas: CampistaDetalhado[];
  adicionarCampista: (
    dados: Omit<Campista, "id">
  ) => ResultadoOperacao;
  atualizarCampista: (
    id: number,
    dados: Omit<Campista, "id">
  ) => ResultadoOperacao;
  excluirCampista: (
    id: number
  ) => void;

  servos: ServoDetalhado[];
  adicionarServo: (
    pessoaId: number
  ) => ResultadoOperacao;
  excluirServo: (
    id: number
  ) => ResultadoExclusao;

  registrosReciclagem: RegistroReciclagem[];
  adicionarRegistroReciclagem: (
    dados: DadosRegistroReciclagem
  ) => ResultadoOperacao;
  atualizarRegistroReciclagem: (
    id: number,
    dados: DadosRegistroReciclagem
  ) => ResultadoOperacao;
  excluirRegistroReciclagem: (
    id: number
  ) => ResultadoOperacao;
  servoPossuiReciclagemValida: (
    servoId: number
  ) => boolean;
  obterUltimaReciclagemValida: (
    servoId: number
  ) => RegistroReciclagem | null;

  experiencias: RegistroExperiencia[];
  registrarExperiencia: (dados: {
    servoId: number;
    eventoId: number;
    funcao: string;
  }) => ResultadoOperacao;
  excluirExperiencia: (id: number) => ResultadoOperacao;
  obterRecomendacoesPorEvento: (eventoId: number) => RecomendacaoExperiencia[];

  autorizacoesIniciais: AutorizacaoInicial[];
  autorizarPrimeiraEscala: (dados: {
    servoId: number;
    eventoId: number;
    mentorServoId: number;
    justificativa: string;
  }) => ResultadoOperacao;
  revogarPrimeiraEscala: (id: number) => ResultadoOperacao;

  escalas: Escala[];
  adicionarEscala: (
    dados: Omit<Escala, "id">
  ) => ResultadoOperacao;
  atualizarEscala: (
    id: number,
    dados: Omit<Escala, "id">
  ) => ResultadoOperacao;
  excluirEscala: (
    id: number
  ) => void;

  celulas: Celula[];
  adicionarCelula: (
    dados: Omit<Celula, "id">
  ) => void;
  atualizarCelula: (
    id: number,
    dados: Omit<Celula, "id">
  ) => ResultadoOperacao;
  excluirCelula: (
    id: number
  ) => ResultadoExclusao;

  membrosCelula: MembroCelulaDetalhado[];
  adicionarMembroCelula: (
    dados: Omit<MembroCelula, "id">
  ) => ResultadoOperacao;
  atualizarMembroCelula: (
    id: number,
    dados: Omit<MembroCelula, "id">
  ) => ResultadoOperacao;
  transferirMembroCelula: (
    id: number,
    novaCelulaId: number,
    dataTransferencia: string
  ) => ResultadoOperacao;
  excluirMembroCelula: (
    id: number
  ) => void;

  materiais: Material[];
  adicionarMaterial: (
    dados: Omit<Material, "id">
  ) => void;
  atualizarMaterial: (
    id: number,
    dados: Omit<Material, "id">
  ) => void;
  excluirMaterial: (
    id: number
  ) => ResultadoExclusao;

  movimentacoesMaterial: MovimentacaoMaterial[];
  registrarMovimentacaoMaterial: (
    dados: Omit<MovimentacaoMaterial, "id">
  ) => ResultadoOperacao;
};

const ChamaFeContext =
  createContext<ChamaFeContextType | undefined>(undefined);

const sucesso = (mensagem: string): ResultadoOperacao => ({
  sucesso: true,
  mensagem,
});

const falha = (mensagem: string): ResultadoOperacao => ({
  sucesso: false,
  mensagem,
});

function carregarDados<T>(chave: string): T[] {
  try {
    const bruto = localStorage.getItem(chave);

    if (!bruto) {
      return [];
    }

    const dados: unknown = JSON.parse(bruto);

    return Array.isArray(dados)
      ? (dados as T[])
      : [];
  } catch {
    return [];
  }
}

function gerarId(registros: { id: number }[]): number {
  return registros.length
    ? Math.max(...registros.map((item) => item.id)) + 1
    : 1;
}

function normalizarCPF(cpf: string): string {
  return cpf.replace(/\D/g, "");
}

function normalizarTexto(texto: string): string {
  return texto.trim().toLocaleLowerCase("pt-BR");
}

function obterDataHoje(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}



function dataISOValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    return false;
  }

  const [ano, mes, dia] = data.split("-").map(Number);
  const teste = new Date(Date.UTC(ano, mes - 1, dia));

  return (
    teste.getUTCFullYear() === ano &&
    teste.getUTCMonth() === mes - 1 &&
    teste.getUTCDate() === dia
  );
}

function calcularIdade(dataNascimento: string): number | null {
  if (!dataISOValida(dataNascimento)) {
    return null;
  }

  const [ano, mes, dia] = dataNascimento.split("-").map(Number);
  const hoje = new Date();

  let idade = hoje.getFullYear() - ano;

  if (
    hoje.getMonth() + 1 < mes ||
    (hoje.getMonth() + 1 === mes && hoje.getDate() < dia)
  ) {
    idade--;
  }

  return idade >= 0 ? idade : null;
}

function periodosSeSobrepoem(
  inicioA: string,
  fimA: string,
  inicioB: string,
  fimB: string
): boolean {
  return Boolean(
    inicioA &&
    fimA &&
    inicioB &&
    fimB &&
    inicioA <= fimB &&
    inicioB <= fimA
  );
}

function formatarData(data: string): string {
  if (!dataISOValida(data)) {
    return "data inválida";
  }

  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

// Carrega registros antigos e adapta o campo eventoId.
// O período considerado continua sendo de cinco anos.

function carregarReciclagens(): RegistroReciclagem[] {
  // Histórico antigo permanece arquivado, sem atribuir aptidão automaticamente.
  return carregarDados<Partial<RegistroReciclagem>>("chamafe_reciclagem")
    .filter((r) => Number.isInteger(r.id) && Number.isInteger(r.servoId))
    .map((r) => ({
      id: r.id as number,
      servoId: r.servoId as number,
      ano: Number(r.ano ?? 0),
      participou: Boolean(r.participou),
      eventoId: typeof r.eventoId === "number" ? r.eventoId : null,
    }));
}

export function ChamaFeProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [pessoas, setPessoas] = useState<Pessoa[]>(
    () => carregarDados("chamafe_pessoas")
  );

  const [eventos, setEventos] = useState<Evento[]>(
    () => carregarDados("chamafe_eventos")
  );

  const [campistasRegistros, setCampistasRegistros] =
    useState<Campista[]>(
      () => carregarDados("chamafe_campistas")
    );

  const [servosRegistros, setServosRegistros] =
    useState<Servo[]>(
      () => carregarDados("chamafe_servos")
    );

  const [registrosReciclagem] =
    useState<RegistroReciclagem[]>(carregarReciclagens);

  const [escalas, setEscalas] = useState<Escala[]>(
    () => carregarDados("chamafe_escalas")
  );
  const [experiencias, setExperiencias] = useState<RegistroExperiencia[]>(
    () => carregarDados<RegistroExperiencia>("chamafe_experiencias")
  );
  const [autorizacoesIniciais, setAutorizacoesIniciais] = useState<AutorizacaoInicial[]>(
    () => carregarDados<AutorizacaoInicial>("chamafe_autorizacoes_iniciais")
  );
  const [celulas, setCelulas] = useState<Celula[]>(
    () => carregarDados("chamafe_celulas")
  );

  const [membrosRegistros, setMembrosRegistros] =
    useState<MembroCelula[]>(
      () => carregarDados("chamafe_membros_celula")
    );

  const [materiais, setMateriais] = useState<Material[]>(
    () => carregarDados("chamafe_materiais")
  );

  const [movimentacoesMaterial, setMovimentacoesMaterial] =
    useState<MovimentacaoMaterial[]>(
      () => carregarDados("chamafe_movimentacoes_material")
    );

  const servos: ServoDetalhado[] = servosRegistros.map((servo) => {
    const pessoa = pessoas.find(
      (item) => item.id === servo.pessoaId
    );

    return {
      ...servo,
      nome: pessoa?.nome ?? "Pessoa não encontrada",
      telefone: pessoa?.telefone ?? "",
      email: pessoa?.email ?? "",
    };
  });

  const campistas: CampistaDetalhado[] =
    campistasRegistros.map((campista) => {
      const pessoa = pessoas.find(
        (item) => item.id === campista.pessoaId
      );

      return {
        ...campista,
        nome: pessoa?.nome ?? "Pessoa não encontrada",
        idade: calcularIdade(pessoa?.dataNascimento ?? ""),
        telefone: pessoa?.telefone ?? "",
        cadastroCompleto: Boolean(
          pessoa &&
          normalizarCPF(pessoa.cpf).length === 11 &&
          dataISOValida(pessoa.dataNascimento)
        ),
      };
    });

  const membrosCelula: MembroCelulaDetalhado[] =
    membrosRegistros.map((membro) => {
      const pessoa = pessoas.find(
        (item) => item.id === membro.pessoaId
      );

      return {
        ...membro,
        nome: pessoa?.nome ?? "Pessoa não encontrada",
        telefone: pessoa?.telefone ?? "",
        email: pessoa?.email ?? "",
      };
    });

  // Persistência local

  useEffect(() => {
    localStorage.setItem("chamafe_pessoas", JSON.stringify(pessoas));
  }, [pessoas]);

  useEffect(() => {
    localStorage.setItem("chamafe_eventos", JSON.stringify(eventos));
  }, [eventos]);

  useEffect(() => {
    localStorage.setItem(
      "chamafe_campistas",
      JSON.stringify(campistasRegistros)
    );
  }, [campistasRegistros]);

  useEffect(() => {
    localStorage.setItem(
      "chamafe_servos",
      JSON.stringify(servosRegistros)
    );
  }, [servosRegistros]);

  useEffect(() => {
    localStorage.setItem(
      "chamafe_reciclagem",
      JSON.stringify(registrosReciclagem)
    );
  }, [registrosReciclagem]);

  useEffect(() => {
    localStorage.setItem("chamafe_escalas", JSON.stringify(escalas));
  }, [escalas]);

  useEffect(() => {
    localStorage.setItem("chamafe_celulas", JSON.stringify(celulas));
  }, [celulas]);

  useEffect(() => {
    localStorage.setItem(
      "chamafe_membros_celula",
      JSON.stringify(membrosRegistros)
    );
  }, [membrosRegistros]);

  useEffect(() => {
    localStorage.setItem("chamafe_materiais", JSON.stringify(materiais));
  }, [materiais]);

  useEffect(() => {
    localStorage.setItem(
      "chamafe_movimentacoes_material",
      JSON.stringify(movimentacoesMaterial)
    );
  }, [movimentacoesMaterial]);

  // Reciclagem e aptidão dos servos

  useEffect(() => {
    localStorage.setItem("chamafe_experiencias", JSON.stringify(experiencias));
  }, [experiencias]);

  useEffect(() => {
    localStorage.setItem("chamafe_autorizacoes_iniciais", JSON.stringify(autorizacoesIniciais));
  }, [autorizacoesIniciais]);



  // Aptidão se conquista por serviço confirmado, em qualquer categoria real.
  // Não se usa cadastro independente de reciclagem para novas aptidões.
  function experienciaRecente(servoId: number): RegistroExperiencia[] {
    const inicio = obterAnoMinimoReciclagem();
    const fim = obterAnoAtual();
    const hoje = obterDataHoje();
    return experiencias.filter((experiencia) => {
      if (experiencia.servoId !== servoId) return false;
      const evento = eventos.find((item) => item.id === experiencia.eventoId);
      if (!evento || evento.tipoEvento === "Reciclagem" ||
          evento.status !== "Encerrado" || evento.dataFim > hoje) return false;
      const ano = Number(evento.dataFim.slice(0, 4));
      return ano >= inicio && ano <= fim;
    });
  }

  function servoPossuiReciclagemValida(servoId: number): boolean {
    return experienciaRecente(servoId).length > 0;
  }

  function obterUltimaReciclagemValida(servoId: number): RegistroReciclagem | null {
    const experiencia = experienciaRecente(servoId)
      .sort((a, b) => {
        const dataA = eventos.find((e) => e.id === a.eventoId)?.dataFim ?? "";
        const dataB = eventos.find((e) => e.id === b.eventoId)?.dataFim ?? "";
        return dataB.localeCompare(dataA) || b.id - a.id;
      })[0];
    if (!experiencia) return null;
    const evento = eventos.find((e) => e.id === experiencia.eventoId)!;
    return {
      id: experiencia.id, servoId, eventoId: evento.id,
      ano: Number(evento.dataFim.slice(0, 4)), participou: true,
    };
  }





  // Pessoas

  function adicionarPessoa(
    dados: Omit<Pessoa, "id">
  ): ResultadoOperacao {
    const cpf = normalizarCPF(dados.cpf);

    if (!dados.nome.trim()) {
      return falha("Informe o nome da pessoa.");
    }

    if (cpf.length !== 11) {
      return falha("O CPF deve possuir 11 dígitos.");
    }

    if (
      pessoas.some(
        (pessoa) => normalizarCPF(pessoa.cpf) === cpf
      )
    ) {
      return falha(
        "Já existe uma pessoa cadastrada com este CPF."
      );
    }

    if (
      dados.dataNascimento &&
      !dataISOValida(dados.dataNascimento)
    ) {
      return falha("Data de nascimento inválida.");
    }

    setPessoas((lista) => [
      ...lista,
      {
        ...dados,
        id: gerarId(lista),
        nome: dados.nome.trim(),
        cpf,
        telefone: dados.telefone.trim(),
        email: dados.email.trim().toLowerCase(),
      },
    ]);

    return sucesso("Pessoa cadastrada com sucesso.");
  }

  function atualizarPessoa(
    id: number,
    dados: Omit<Pessoa, "id">
  ): ResultadoOperacao {
    if (!pessoas.some((pessoa) => pessoa.id === id)) {
      return falha("Pessoa não encontrada.");
    }

    const cpf = normalizarCPF(dados.cpf);

    if (!dados.nome.trim() || cpf.length !== 11) {
      return falha(
        "Informe um nome e um CPF com 11 dígitos."
      );
    }

    if (
      pessoas.some(
        (pessoa) =>
          pessoa.id !== id &&
          normalizarCPF(pessoa.cpf) === cpf
      )
    ) {
      return falha(
        "Já existe outra pessoa cadastrada com este CPF."
      );
    }

    if (
      dados.dataNascimento &&
      !dataISOValida(dados.dataNascimento)
    ) {
      return falha("Data de nascimento inválida.");
    }

    setPessoas((lista) =>
      lista.map((pessoa) =>
        pessoa.id === id
          ? {
              ...dados,
              id,
              nome: dados.nome.trim(),
              cpf,
              telefone: dados.telefone.trim(),
              email: dados.email.trim().toLowerCase(),
            }
          : pessoa
      )
    );

    return sucesso("Pessoa atualizada com sucesso.");
  }

  function excluirPessoa(id: number): ResultadoExclusao {
    if (!pessoas.some((pessoa) => pessoa.id === id)) {
      return falha("Pessoa não encontrada.");
    }

    if (
      campistasRegistros.some(
        (item) => item.pessoaId === id
      )
    ) {
      return falha(
        "Esta pessoa possui histórico como campista."
      );
    }

    if (
      servosRegistros.some(
        (item) => item.pessoaId === id
      )
    ) {
      return falha(
        "Esta pessoa possui vínculo como servo."
      );
    }

    if (
      membrosRegistros.some(
        (item) => item.pessoaId === id
      )
    ) {
      return falha(
        "Esta pessoa possui histórico em células."
      );
    }

    setPessoas((lista) =>
      lista.filter((pessoa) => pessoa.id !== id)
    );

    return sucesso("Pessoa excluída com sucesso.");
  }

  // Eventos

  function validarEvento(
    dados: Omit<Evento, "id">,
    idIgnorado?: number
  ): ResultadoOperacao {
    if (!dados.nome.trim()) {
      return falha("Informe o nome do evento.");
    }

    if (!(TIPOS_EVENTO as readonly string[]).includes(dados.tipoEvento)) {
      return falha("Tipo de evento inválido.");
    }

    if (!STATUS_EVENTO.includes(dados.status)) {
      return falha("Status de evento inválido.");
    }

    if (
      !dataISOValida(dados.dataInicio) ||
      !dataISOValida(dados.dataFim)
    ) {
      return falha("Informe datas válidas para o evento.");
    }

    if (dados.dataFim < dados.dataInicio) {
      return falha(
        "A data final não pode ser anterior à inicial."
      );
    }

    if (
      !Number.isInteger(dados.limiteParticipantes) ||
      dados.limiteParticipantes <= 0
    ) {
      return falha(
        "O limite de participantes deve ser maior que zero."
      );
    }

    if (
      eventos.some(
        (item) =>
          item.id !== idIgnorado &&
          normalizarTexto(item.nome) ===
            normalizarTexto(dados.nome) &&
          item.dataInicio === dados.dataInicio
      )
    ) {
      return falha(
        "Já existe um evento com esse nome iniciando na mesma data."
      );
    }

    return sucesso("Evento válido.");
  }

  function adicionarEvento(
    dados: Omit<Evento, "id">
  ): ResultadoOperacao {
    const validacao = validarEvento(dados);

    if (!validacao.sucesso) {
      return validacao;
    }

    setEventos((lista) => [
      ...lista,
      {
        ...dados,
        nome: dados.nome.trim(),
        id: gerarId(lista),
      },
    ]);

    return sucesso("Evento cadastrado com sucesso.");
  }

  function atualizarEvento(
    id: number,
    dados: Omit<Evento, "id">
  ): ResultadoOperacao {
    const anterior = eventos.find(
      (evento) => evento.id === id
    );

    if (!anterior) {
      return falha("Evento não encontrado.");
    }

        if (experiencias.some((x) => x.eventoId === id) && (
      dados.tipoEvento !== anterior?.tipoEvento ||
      dados.status !== anterior?.status ||
      dados.dataInicio !== anterior?.dataInicio ||
      dados.dataFim !== anterior?.dataFim
    )) {
      return falha("Este evento possui experiências confirmadas. Não é permitido alterar categoria, status ou datas.");
    }
    const validacao = validarEvento(dados, id);

    if (!validacao.sucesso) {
      return validacao;
    }

    const vinculadosReciclagem =
      registrosReciclagem.some(
        (registro) => registro.eventoId === id
      );

    if (
      vinculadosReciclagem &&
      (
        dados.tipoEvento !== "Reciclagem" ||
        dados.status !== "Encerrado" ||
        dados.dataInicio !== anterior.dataInicio ||
        dados.dataFim !== anterior.dataFim
      )
    ) {
      return falha(
        "Este evento possui registros de reciclagem. Não é possível alterar seu tipo, status ou período. O nome e o limite podem ser editados."
      );
    }

    if (
      campistasRegistros.some(
        (campista) => campista.eventoId === id
      ) &&
      dados.tipoEvento !== "Acampamento"
    ) {
      return falha(
        "O evento possui campistas e deve permanecer do tipo Acampamento."
      );
    }

    if (
      membrosRegistros.some(
        (membro) => membro.eventoOrigemId === id
      ) &&
      dados.tipoEvento !== "Acampamento"
    ) {
      return falha(
        "Este evento é origem de membros de células e deve permanecer do tipo Acampamento."
      );
    }

    const aprovados = campistasRegistros.filter(
      (campista) =>
        campista.eventoId === id &&
        campista.statusInscricao === "Aprovado"
    ).length;

    if (dados.limiteParticipantes < aprovados) {
      return falha(
        `Este evento já possui ${aprovados} campistas aprovados.`
      );
    }

    // Alterar o evento não pode criar conflito
    // nas escalas de um mesmo servo.

    for (
      const escalaAtual of escalas.filter(
        (escala) => escala.eventoId === id
      )
    ) {
      for (
        const outraEscala of escalas.filter(
          (escala) =>
            escala.servoId === escalaAtual.servoId &&
            escala.eventoId !== id
        )
      ) {
        const outroEvento = eventos.find(
          (evento) => evento.id === outraEscala.eventoId
        );

        if (
          dados.status !== "Cancelado" &&
          outroEvento &&
          outroEvento.status !== "Cancelado" &&
          periodosSeSobrepoem(
            dados.dataInicio,
            dados.dataFim,
            outroEvento.dataInicio,
            outroEvento.dataFim
          )
        ) {
          const servo = servos.find(
            (item) => item.id === escalaAtual.servoId
          );

          return falha(
            `A alteração criaria conflito de agenda para ${
              servo?.nome ?? "um servo"
            } com o evento "${outroEvento.nome}".`
          );
        }
      }
    }

    setEventos((lista) =>
      lista.map((evento) =>
        evento.id === id
          ? {
              ...dados,
              id,
              nome: dados.nome.trim(),
            }
          : evento
      )
    );

    return sucesso("Evento atualizado com sucesso.");
  }

  function excluirEvento(id: number): ResultadoExclusao {
    if (autorizacoesIniciais.some((a) => a.eventoId === id)) {
      return falha("Este evento possui autorizações de primeira escala. Revogue-as antes de excluir o evento.");
    }

    if (experiencias.some((x) => x.eventoId === id)) {
      return falha("O evento possui experiências confirmadas e não pode ser excluído.");
    }

    if (!eventos.some((evento) => evento.id === id)) {
      return falha("Evento não encontrado.");
    }

    if (
      campistasRegistros.some(
        (campista) => campista.eventoId === id
      )
    ) {
      return falha(
        "Este evento possui campistas vinculados."
      );
    }

    if (
      escalas.some(
        (escala) => escala.eventoId === id
      )
    ) {
      return falha(
        "Este evento possui servos escalados."
      );
    }

    if (
      membrosRegistros.some(
        (membro) => membro.eventoOrigemId === id
      )
    ) {
      return falha(
        "Este evento consta como origem de membros de células."
      );
    }

    if (
      registrosReciclagem.some(
        (registro) => registro.eventoId === id
      )
    ) {
      return falha(
        "Este evento possui registros de reciclagem e não pode ser excluído."
      );
    }

    setEventos((lista) =>
      lista.filter((evento) => evento.id !== id)
    );

    return sucesso("Evento excluído com sucesso.");
  }

  // Campistas

  function validarCampista(
    dados: Omit<Campista, "id">,
    idIgnorado?: number
  ): ResultadoOperacao {
    const pessoa = pessoas.find(
      (item) => item.id === dados.pessoaId
    );

    if (!pessoa) {
      return falha("Pessoa não encontrada.");
    }

    if (
      normalizarCPF(pessoa.cpf).length !== 11 ||
      !dataISOValida(pessoa.dataNascimento)
    ) {
      return falha(
        "O cadastro da pessoa está incompleto."
      );
    }

    const idade = calcularIdade(pessoa.dataNascimento);

    if (idade === null) {
      return falha(
        "Não foi possível calcular a idade da pessoa."
      );
    }

    if (
      idade < 18 &&
      !dados.responsavel.trim()
    ) {
      return falha(
        "Campistas menores de 18 anos precisam de responsável."
      );
    }

    const evento = eventos.find(
      (item) => item.id === dados.eventoId
    );

    if (!evento) {
      return falha("Evento não encontrado.");
    }

    if (evento.tipoEvento !== "Acampamento") {
      return falha(
        "Campistas só podem ser inscritos em eventos do tipo Acampamento."
      );
    }

    if (
      idIgnorado === undefined &&
      (
        evento.status === "Cancelado" ||
        evento.status === "Encerrado"
      )
    ) {
      return falha(
        "Não é possível inscrever campistas em evento cancelado ou encerrado."
      );
    }

    if (
      campistasRegistros.some(
        (item) =>
          item.id !== idIgnorado &&
          item.pessoaId === dados.pessoaId &&
          item.eventoId === dados.eventoId
      )
    ) {
      return falha(
        "Esta pessoa já está inscrita neste evento."
      );
    }

    if (dados.statusInscricao === "Aprovado") {
      const aprovados = campistasRegistros.filter(
        (item) =>
          item.id !== idIgnorado &&
          item.eventoId === dados.eventoId &&
          item.statusInscricao === "Aprovado"
      ).length;

      if (aprovados >= evento.limiteParticipantes) {
        return falha(
          "O evento atingiu sua capacidade máxima."
        );
      }
    }

    return sucesso("Campista válido.");
  }

  function adicionarCampista(
    dados: Omit<Campista, "id">
  ): ResultadoOperacao {
    const validacao = validarCampista(dados);

    if (!validacao.sucesso) {
      return validacao;
    }

    setCampistasRegistros((lista) => [
      ...lista,
      {
        ...dados,
        id: gerarId(lista),
        responsavel: dados.responsavel.trim(),
        historicoSaude: dados.historicoSaude.trim(),
      },
    ]);

    return sucesso("Campista cadastrado com sucesso.");
  }

  function atualizarCampista(
    id: number,
    dados: Omit<Campista, "id">
  ): ResultadoOperacao {
    if (
      !campistasRegistros.some(
        (item) => item.id === id
      )
    ) {
      return falha("Campista não encontrado.");
    }

    const validacao = validarCampista(dados, id);

    if (!validacao.sucesso) {
      return validacao;
    }

    setCampistasRegistros((lista) =>
      lista.map((item) =>
        item.id === id
          ? {
              ...dados,
              id,
              responsavel: dados.responsavel.trim(),
              historicoSaude: dados.historicoSaude.trim(),
            }
          : item
      )
    );

    return sucesso("Campista atualizado com sucesso.");
  }

  function excluirCampista(id: number): void {
    setCampistasRegistros((lista) =>
      lista.filter((item) => item.id !== id)
    );
  }

  // Servos

  function adicionarServo(
    pessoaId: number
  ): ResultadoOperacao {
    if (!pessoas.some((pessoa) => pessoa.id === pessoaId)) {
      return falha("Pessoa não encontrada.");
    }

    if (
      servosRegistros.some(
        (servo) => servo.pessoaId === pessoaId
      )
    ) {
      return falha(
        "Esta pessoa já possui vínculo como servo."
      );
    }

    setServosRegistros((lista) => [
      ...lista,
      {
        id: gerarId(lista),
        pessoaId,
      },
    ]);

    return sucesso("Servo cadastrado com sucesso.");
  }

  function excluirServo(id: number): ResultadoExclusao {
    if (autorizacoesIniciais.some((a) => a.servoId === id || a.mentorServoId === id)) {
      return falha("Este servo possui vínculo de primeira escala ou mentoria. Revise as autorizações antes de excluí-lo.");
    }

    if (experiencias.some((x) => x.servoId === id)) {
      return falha("Este servo possui histórico de experiência; não é possível excluí-lo.");
    }

    if (!servosRegistros.some((servo) => servo.id === id)) {
      return falha("Servo não encontrado.");
    }

    if (
      registrosReciclagem.some(
        (registro) => registro.servoId === id
      )
    ) {
      return falha(
        "Este servo possui histórico de reciclagem."
      );
    }

    if (
      escalas.some(
        (escala) => escala.servoId === id
      )
    ) {
      return falha(
        "Este servo possui histórico em equipes."
      );
    }

    setServosRegistros((lista) =>
      lista.filter((servo) => servo.id !== id)
    );

    return sucesso("Servo removido com sucesso.");
  }

  // Reciclagem vinculada aos eventos



  function adicionarRegistroReciclagem(
    _dados: DadosRegistroReciclagem
  ): ResultadoOperacao {
    return falha("Este módulo é histórico. A aptidão agora é calculada pela experiência confirmada em eventos reais.");
  }

  function atualizarRegistroReciclagem(
    _id: number,
    _dados: DadosRegistroReciclagem
  ): ResultadoOperacao {
    return falha("Este módulo é histórico. A aptidão agora é calculada pela experiência confirmada em eventos reais.");
  }

  function excluirRegistroReciclagem(
    _id: number
  ): ResultadoOperacao {
    return falha("Este módulo é histórico. A aptidão agora é calculada pela experiência confirmada em eventos reais.");
  }

  // Escalas

  // HISTÓRICO CONFIRMADO DE EXPERIÊNCIA EM QUALQUER EVENTO
  // Separado da certificação de reciclagem (que mantém sua regra de 5 anos).
  function registrarExperiencia(dados: {
    servoId: number;
    eventoId: number;
    funcao: string;
  }): ResultadoOperacao {
    if (!servosRegistros.some((s) => s.id === dados.servoId)) {
      return falha("Servo não encontrado.");
    }
    const evento = eventos.find((e) => e.id === dados.eventoId);
    if (!evento) return falha("Evento não encontrado.");
    if (evento.tipoEvento === "Reciclagem") return falha("Reciclagem não é um evento real. Selecione um evento onde o servo trabalhou.");
    if (evento.status !== "Encerrado" || evento.dataFim > obterDataHoje() ||
      !dataISOValida(evento.dataInicio) || !dataISOValida(evento.dataFim)) {
      return falha("A experiência só pode ser confirmada em evento encerrado e já realizado.");
    }
    if (!dados.funcao.trim() || dados.funcao.trim().length > 100) {
      return falha("Informe uma equipe ou função com até 100 caracteres.");
    }
    if (experiencias.some((x) => x.servoId === dados.servoId && x.eventoId === dados.eventoId)) {
      return falha("Este servo já tem experiência confirmada neste evento. Cada evento conta uma vez.");
    }
    setExperiencias((lista) => [...lista, {
      id: gerarId(lista),
      servoId: dados.servoId,
      eventoId: dados.eventoId,
      funcao: dados.funcao.trim(),
      confirmadoEm: obterDataHoje(),
    }]);
    return sucesso("Experiência registrada. O ranking foi atualizado.");
  }

  function excluirExperiencia(id: number): ResultadoOperacao {
    const registro = experiencias.find((x) => x.id === id);
    if (registro && experienciaRecente(registro.servoId).some((x) => x.id === id)) {
      const restantes = experienciaRecente(registro.servoId).filter((x) => x.id !== id);
      const possuiEscala = escalas.some((e) => {
        if (e.servoId !== registro.servoId) return false;
        const evento = eventos.find((x) => x.id === e.eventoId);
        return Boolean(evento && evento.status !== "Cancelado" && evento.dataFim >= obterDataHoje());
      });
      const atuaComoMentor = autorizacoesIniciais.some((a) => a.mentorServoId === registro.servoId &&
        escalas.some((e) => e.servoId === a.servoId && e.eventoId === a.eventoId));
      if (!restantes.length && (possuiEscala || atuaComoMentor)) {
        return falha("Esta é a última experiência válida de um servo com escala ou mentoria ativa. Revise essas vinculações antes de removê-la.");
      }
    }

    if (!experiencias.some((x) => x.id === id)) {
      return falha("Experiência não encontrada.");
    }
    setExperiencias((lista) => lista.filter((x) => x.id !== id));
    return sucesso("Experiência retirada do histórico.");
  }

  function obterRecomendacoesPorEvento(eventoId: number): RecomendacaoExperiencia[] {
    const alvo = eventos.find((e) => e.id === eventoId);
    if (!alvo) return [];

    return servos.map((servo) => {
      const registros = experiencias.filter((x) => {
        if (x.servoId !== servo.id || x.eventoId === alvo.id) return false;
        const evento = eventos.find((e) => e.id === x.eventoId);
        return Boolean(evento && evento.tipoEvento === alvo.tipoEvento &&
          evento.status === "Encerrado" && evento.dataFim <= obterDataHoje());
      });
      const idsUnicos = new Set(registros.map((x) => x.eventoId));
      const datas = registros.map((x) =>
        eventos.find((e) => e.id === x.eventoId)?.dataFim ?? ""
      ).filter(Boolean).sort((a, b) => b.localeCompare(a));
      const conflito = escalas.some((escala) => {
        if (escala.servoId !== servo.id || escala.eventoId === alvo.id) return false;
        const outro = eventos.find((e) => e.id === escala.eventoId);
        return Boolean(outro && outro.status !== "Cancelado" &&
          periodosSeSobrepoem(alvo.dataInicio, alvo.dataFim, outro.dataInicio, outro.dataFim));
      });
      return {
        servoId: servo.id,
        nome: servo.nome,
        totalExperiencias: idsUnicos.size,
        ultimaParticipacao: datas[0] ?? null,
        apto: servoPossuiReciclagemValida(servo.id),
        estreanteAutorizado: autorizacoesIniciais.some((a) =>
          a.servoId === servo.id && a.eventoId === alvo.id
        ),
        mentorEscalado: autorizacoesIniciais.some((a) =>
          a.servoId === servo.id && a.eventoId === alvo.id &&
          escalas.some((e) => e.servoId === a.mentorServoId && e.eventoId === alvo.id)
        ),
        conflito,
        jaEscalado: escalas.some((x) => x.servoId === servo.id && x.eventoId === alvo.id),
      };
    }).sort((a, b) =>
      b.totalExperiencias - a.totalExperiencias ||
      (b.ultimaParticipacao ?? "").localeCompare(a.ultimaParticipacao ?? "") ||
      a.nome.localeCompare(b.nome, "pt-BR")
    );
  }

  // Exceção controlada para primeira escala (ou retorno após cinco anos sem serviço).
  function autorizarPrimeiraEscala(dados: {
    servoId: number;
    eventoId: number;
    mentorServoId: number;
    justificativa: string;
  }): ResultadoOperacao {
    const evento = eventos.find((e) => e.id === dados.eventoId);
    if (!evento || evento.tipoEvento === "Reciclagem" ||
        evento.status === "Cancelado" || evento.status === "Encerrado" ||
        evento.dataFim < obterDataHoje()) {
      return falha("Selecione um evento real ainda não concluído.");
    }
    if (!servos.some((s) => s.id === dados.servoId) ||
        !servos.some((s) => s.id === dados.mentorServoId)) {
      return falha("Novo servo ou mentor não encontrado.");
    }
    if (dados.servoId === dados.mentorServoId) {
      return falha("O mentor precisa ser outra pessoa.");
    }
    if (servoPossuiReciclagemValida(dados.servoId)) {
      return falha("O servo já está apto. Não precisa de autorização excepcional.");
    }
    if (!servoPossuiReciclagemValida(dados.mentorServoId)) {
      return falha("O mentor deve possuir experiência recente confirmada.");
    }
    if (dados.justificativa.trim().length < 10 || dados.justificativa.trim().length > 300) {
      return falha("Registre a justificativa e as condições de supervisão (10 a 300 caracteres).");
    }
    if (autorizacoesIniciais.some((a) => a.servoId === dados.servoId && a.eventoId === dados.eventoId)) {
      return falha("Já existe autorização para esse servo e evento.");
    }
    setAutorizacoesIniciais((lista) => [...lista, {
      id: gerarId(lista),
      servoId: dados.servoId,
      eventoId: dados.eventoId,
      mentorServoId: dados.mentorServoId,
      justificativa: dados.justificativa.trim(),
      autorizadoEm: obterDataHoje(),
    }]);
    return sucesso("Autorização registrada. Escale o mentor antes do novo servo.");
  }

  function revogarPrimeiraEscala(id: number): ResultadoOperacao {
    const autorizacao = autorizacoesIniciais.find((a) => a.id === id);
    if (!autorizacao) return falha("Autorização não encontrada.");
    if (escalas.some((e) => e.eventoId === autorizacao.eventoId && e.servoId === autorizacao.servoId)) {
      return falha("Remova primeiro a escala do servo antes de revogar a autorização.");
    }
    setAutorizacoesIniciais((lista) => lista.filter((a) => a.id !== id));
    return sucesso("Autorização revogada.");
  }
  function validarEscala(
    dados: Omit<Escala, "id">,
    idIgnorado?: number
  ): ResultadoOperacao {
    if (
      !servosRegistros.some(
        (servo) => servo.id === dados.servoId
      )
    ) {
      return falha("Servo não encontrado.");
    }

    const novoEvento = eventos.find(
      (evento) => evento.id === dados.eventoId
    );

    if (!novoEvento) {
      return falha("Evento não encontrado.");
    }

    if (novoEvento.status === "Cancelado") {
      return falha(
        "Não é possível escalar um servo em evento cancelado."
      );
    }

    if (
      !dataISOValida(novoEvento.dataInicio) ||
      !dataISOValida(novoEvento.dataFim)
    ) {
      return falha(
        "O evento não possui datas válidas."
      );
    }

        // Quem nunca serviu pode começar mediante autorização + mentor já escalado.
    if (!servoPossuiReciclagemValida(dados.servoId)) {
      const autorizacao = autorizacoesIniciais.find(
        (a) => a.servoId === dados.servoId && a.eventoId === dados.eventoId
      );
      if (!autorizacao) {
        return falha("Servo sem serviço confirmado nos últimos cinco anos. Autorize a primeira escala supervisionada na tela Aptidão e experiência.");
      }
      if (!servoPossuiReciclagemValida(autorizacao.mentorServoId)) {
        return falha("O mentor indicado não está mais apto. Revise a autorização.");
      }
      if (!escalas.some((e) => e.eventoId === dados.eventoId && e.servoId === autorizacao.mentorServoId)) {
        return falha("Escale o mentor no mesmo evento antes de escalar o iniciante.");
      }
    }
    if (escalas.some((e) => e.id !== idIgnorado && e.servoId === dados.servoId && e.eventoId === dados.eventoId)) {
      return falha("O servo já está escalado neste evento.");
    }

    

    if (!dados.equipe.trim()) {
      return falha("Informe a equipe.");
    }

    for (
      const escala of escalas.filter(
        (item) =>
          item.servoId === dados.servoId &&
          item.id !== idIgnorado
      )
    ) {
      const outroEvento = eventos.find(
        (evento) => evento.id === escala.eventoId
      );

      if (
        outroEvento &&
        outroEvento.status !== "Cancelado" &&
        periodosSeSobrepoem(
          novoEvento.dataInicio,
          novoEvento.dataFim,
          outroEvento.dataInicio,
          outroEvento.dataFim
        )
      ) {
        return falha(
          `Este servo já está escalado no evento "${
            outroEvento.nome
          }", no período de ${
            formatarData(outroEvento.dataInicio)
          } a ${formatarData(outroEvento.dataFim)}.`
        );
      }
    }

    return sucesso("Escala válida.");
  }

  function adicionarEscala(
    dados: Omit<Escala, "id">
  ): ResultadoOperacao {
    const validacao = validarEscala(dados);

    if (!validacao.sucesso) {
      return validacao;
    }

    setEscalas((lista) => [
      ...lista,
      {
        ...dados,
        equipe: dados.equipe.trim(),
        id: gerarId(lista),
      },
    ]);

    return sucesso("Servo escalado com sucesso.");
  }

  function atualizarEscala(
    id: number,
    dados: Omit<Escala, "id">
  ): ResultadoOperacao {
    const escalaOriginal = escalas.find((e) => e.id === id);
    if (escalaOriginal && (escalaOriginal.servoId !== dados.servoId || escalaOriginal.eventoId !== dados.eventoId) &&
        autorizacoesIniciais.some((a) => a.mentorServoId === escalaOriginal.servoId &&
          a.eventoId === escalaOriginal.eventoId &&
          escalas.some((e) => e.servoId === a.servoId && e.eventoId === a.eventoId))) {
      return falha("Este servo é mentor de um iniciante escalado. Mantenha a mentoria ou reorganize as escalas antes de alterar o evento ou o servo.");
    }

    if (
      !escalas.some(
        (escala) => escala.id === id
      )
    ) {
      return falha("Escala não encontrada.");
    }

    const validacao = validarEscala(dados, id);

    if (!validacao.sucesso) {
      return validacao;
    }

    setEscalas((lista) =>
      lista.map((escala) =>
        escala.id === id
          ? {
              ...dados,
              equipe: dados.equipe.trim(),
              id,
            }
          : escala
      )
    );

    return sucesso("Escala atualizada com sucesso.");
  }

  function excluirEscala(id: number): void {
    const original = escalas.find((e) => e.id === id);
    if (original && autorizacoesIniciais.some((a) =>
      a.mentorServoId === original.servoId && a.eventoId === original.eventoId &&
      escalas.some((e) => e.servoId === a.servoId && e.eventoId === a.eventoId)
    )) {
      window.alert("Este servo é mentor de um iniciante escalado. Reorganize a supervisão antes de removê-lo.");
      return;
    }

    setEscalas((lista) =>
      lista.filter((escala) => escala.id !== id)
    );
  }

  // Células

  function adicionarCelula(
    dados: Omit<Celula, "id">
  ): void {
    setCelulas((lista) => [
      ...lista,
      {
        ...dados,
        id: gerarId(lista),
      },
    ]);
  }

  function atualizarCelula(
    id: number,
    dados: Omit<Celula, "id">
  ): ResultadoOperacao {
    if (!celulas.some((celula) => celula.id === id)) {
      return falha("Célula não encontrada.");
    }

    if (
      dados.status === "Inativa" &&
      membrosRegistros.some(
        (membro) =>
          membro.celulaId === id &&
          membro.status === "Ativo"
      )
    ) {
      return falha(
        "A célula possui membros ativos e não pode ser inativada."
      );
    }

    setCelulas((lista) =>
      lista.map((celula) =>
        celula.id === id
          ? {
              ...dados,
              id,
            }
          : celula
      )
    );

    return sucesso("Célula atualizada com sucesso.");
  }

  function excluirCelula(
    id: number
  ): ResultadoExclusao {
    if (!celulas.some((celula) => celula.id === id)) {
      return falha("Célula não encontrada.");
    }

    if (
      membrosRegistros.some(
        (membro) => membro.celulaId === id
      )
    ) {
      return falha(
        "Esta célula possui histórico de membros."
      );
    }

    setCelulas((lista) =>
      lista.filter((celula) => celula.id !== id)
    );

    return sucesso("Célula excluída com sucesso.");
  }

  // Membros de células

  function validarMembro(
    dados: Omit<MembroCelula, "id">,
    idIgnorado?: number
  ): ResultadoOperacao {
    if (
      !pessoas.some(
        (pessoa) => pessoa.id === dados.pessoaId
      )
    ) {
      return falha("Pessoa não encontrada.");
    }

    const celula = celulas.find(
      (item) => item.id === dados.celulaId
    );

    if (!celula) {
      return falha("Célula não encontrada.");
    }

    if (
      dados.status === "Ativo" &&
      celula.status !== "Ativa"
    ) {
      return falha(
        "Não é possível vincular membro ativo a uma célula inativa."
      );
    }

    if (
      !dataISOValida(dados.dataEntrada) ||
      dados.dataEntrada > obterDataHoje()
    ) {
      return falha("Data de entrada inválida.");
    }

    if (dados.eventoOrigemId !== null) {
      const origem = eventos.find(
        (evento) => evento.id === dados.eventoOrigemId
      );

      if (!origem || origem.tipoEvento !== "Acampamento") {
        return falha(
          "A origem deve ser um evento do tipo Acampamento."
        );
      }
    }

    if (dados.status === "Ativo") {
      if (dados.dataSaida !== null) {
        return falha(
          "Um vínculo ativo não pode possuir data de saída."
        );
      }

      if (
        membrosRegistros.some(
          (membro) =>
            membro.id !== idIgnorado &&
            membro.pessoaId === dados.pessoaId &&
            membro.status === "Ativo"
        )
      ) {
        return falha(
          "Esta pessoa já possui vínculo ativo com uma célula."
        );
      }
    } else {
      if (
        !dados.dataSaida ||
        !dataISOValida(dados.dataSaida) ||
        dados.dataSaida < dados.dataEntrada ||
        dados.dataSaida > obterDataHoje()
      ) {
        return falha(
          "A data de saída deve estar entre a data de entrada e hoje."
        );
      }
    }

    return sucesso("Vínculo válido.");
  }

  function adicionarMembroCelula(
    dados: Omit<MembroCelula, "id">
  ): ResultadoOperacao {
    const validacao = validarMembro(dados);

    if (!validacao.sucesso) {
      return validacao;
    }

    setMembrosRegistros((lista) => [
      ...lista,
      {
        ...dados,
        id: gerarId(lista),
      },
    ]);

    return sucesso("Membro vinculado com sucesso.");
  }

  function atualizarMembroCelula(
    id: number,
    dados: Omit<MembroCelula, "id">
  ): ResultadoOperacao {
    const atual = membrosRegistros.find(
      (membro) => membro.id === id
    );

    if (!atual) {
      return falha("Vínculo não encontrado.");
    }

    if (atual.pessoaId !== dados.pessoaId) {
      return falha(
        "Não é possível trocar a pessoa deste vínculo."
      );
    }

    if (atual.celulaId !== dados.celulaId) {
      return falha(
        "Use Transferir para mudar a célula."
      );
    }

    if (
      atual.status === "Inativo" &&
      dados.status === "Ativo"
    ) {
      return falha(
        "Um vínculo encerrado não pode ser reativado."
      );
    }

    const validacao = validarMembro(dados, id);

    if (!validacao.sucesso) {
      return validacao;
    }

    setMembrosRegistros((lista) =>
      lista.map((membro) =>
        membro.id === id
          ? {
              ...dados,
              id,
            }
          : membro
      )
    );

    return sucesso("Vínculo atualizado com sucesso.");
  }

  function transferirMembroCelula(
    id: number,
    novaCelulaId: number,
    dataTransferencia: string
  ): ResultadoOperacao {
    const atual = membrosRegistros.find(
      (membro) => membro.id === id
    );

    if (!atual) {
      return falha("Vínculo não encontrado.");
    }

    if (atual.status !== "Ativo") {
      return falha(
        "Somente membros ativos podem ser transferidos."
      );
    }

    if (atual.celulaId === novaCelulaId) {
      return falha(
        "Selecione uma célula diferente da atual."
      );
    }

    const novaCelula = celulas.find(
      (celula) => celula.id === novaCelulaId
    );

    if (
      !novaCelula ||
      novaCelula.status !== "Ativa"
    ) {
      return falha("Selecione uma célula ativa.");
    }

    if (
      !dataISOValida(dataTransferencia) ||
      dataTransferencia < atual.dataEntrada ||
      dataTransferencia > obterDataHoje()
    ) {
      return falha("Data de transferência inválida.");
    }

    setMembrosRegistros((lista) => [
      ...lista.map((membro) =>
        membro.id === id
          ? {
              ...membro,
              status: "Inativo" as const,
              dataSaida: dataTransferencia,
            }
          : membro
      ),
      {
        id: gerarId(lista),
        pessoaId: atual.pessoaId,
        celulaId: novaCelulaId,
        eventoOrigemId: atual.eventoOrigemId,
        dataEntrada: dataTransferencia,
        status: "Ativo",
        dataSaida: null,
      },
    ]);

    return sucesso(
      "Transferência realizada com sucesso."
    );
  }

  function excluirMembroCelula(id: number): void {
    setMembrosRegistros((lista) =>
      lista.filter((membro) => membro.id !== id)
    );
  }

  // Materiais e estoque

  function adicionarMaterial(
    dados: Omit<Material, "id">
  ): void {
    setMateriais((lista) => [
      ...lista,
      {
        ...dados,
        id: gerarId(lista),
      },
    ]);
  }

  function atualizarMaterial(
    id: number,
    dados: Omit<Material, "id">
  ): void {
    setMateriais((lista) =>
      lista.map((material) =>
        material.id === id
          ? {
              ...dados,
              id,
            }
          : material
      )
    );
  }

  function excluirMaterial(
    id: number
  ): ResultadoExclusao {
    if (!materiais.some((material) => material.id === id)) {
      return falha("Material não encontrado.");
    }

    if (
      movimentacoesMaterial.some(
        (movimentacao) => movimentacao.materialId === id
      )
    ) {
      return falha(
        "Este material possui histórico de estoque."
      );
    }

    setMateriais((lista) =>
      lista.filter((material) => material.id !== id)
    );

    return sucesso("Material excluído com sucesso.");
  }

  function registrarMovimentacaoMaterial(
    dados: Omit<MovimentacaoMaterial, "id">
  ): ResultadoOperacao {
    const material = materiais.find(
      (item) => item.id === dados.materialId
    );

    if (!material) {
      return falha("Material não encontrado.");
    }

    if (
      !Number.isFinite(dados.quantidade) ||
      dados.quantidade <= 0
    ) {
      return falha("Quantidade inválida.");
    }

    if (!dataISOValida(dados.data)) {
      return falha("Data da movimentação inválida.");
    }

    const estoque = movimentacoesMaterial
      .filter((item) => item.materialId === dados.materialId)
      .reduce(
        (total, item) =>
          total +
          (
            item.tipo === "Entrada"
              ? item.quantidade
              : -item.quantidade
          ),
        0
      );

    if (
      dados.tipo === "Saída" &&
      dados.quantidade > estoque
    ) {
      return falha(
        `Estoque insuficiente. Disponível: ${
          estoque
        } ${material.unidade}.`
      );
    }

    setMovimentacoesMaterial((lista) => [
      ...lista,
      {
        ...dados,
        id: gerarId(lista),
        observacao: dados.observacao.trim(),
      },
    ]);

    return sucesso("Movimentação registrada com sucesso.");
  }

  return (
    <ChamaFeContext.Provider
      value={{
        pessoas,
        adicionarPessoa,
        atualizarPessoa,
        excluirPessoa,

        eventos,
        adicionarEvento,
        atualizarEvento,
        excluirEvento,

        campistas,
        adicionarCampista,
        atualizarCampista,
        excluirCampista,

        servos,
        adicionarServo,
        excluirServo,

        registrosReciclagem,
        adicionarRegistroReciclagem,
        atualizarRegistroReciclagem,
        excluirRegistroReciclagem,
        servoPossuiReciclagemValida,
        obterUltimaReciclagemValida,

        experiencias, registrarExperiencia, excluirExperiencia, obterRecomendacoesPorEvento,
      autorizacoesIniciais, autorizarPrimeiraEscala, revogarPrimeiraEscala,
        escalas,
        adicionarEscala,
        atualizarEscala,
        excluirEscala,

        celulas,
        adicionarCelula,
        atualizarCelula,
        excluirCelula,

        membrosCelula,
        adicionarMembroCelula,
        atualizarMembroCelula,
        transferirMembroCelula,
        excluirMembroCelula,

        materiais,
        adicionarMaterial,
        atualizarMaterial,
        excluirMaterial,

        movimentacoesMaterial,
        registrarMovimentacaoMaterial,
      }}
    >
      {children}
    </ChamaFeContext.Provider>
  );


}

export function useChamaFe(): ChamaFeContextType {
  const context = useContext(ChamaFeContext);

  if (!context) {
    throw new Error(
      "useChamaFe deve ser usado dentro de ChamaFeProvider"
    );
  }

  return context;
}