import { useState } from "react";
import type { FormEvent } from "react";

import {
  useNavigate,
} from "react-router";

import {
  useChamaFe,
  type MembroCelulaDetalhado,
} from "../contexts/ChamaFeContext";

import "./Membros.css";

/* ========================================
   DATA DE HOJE
======================================== */

function obterDataHoje() {
  const agora =
    new Date();

  const ano =
    agora.getFullYear();

  const mes =
    String(
      agora.getMonth() + 1
    ).padStart(
      2,
      "0"
    );

  const dia =
    String(
      agora.getDate()
    ).padStart(
      2,
      "0"
    );

  return `${ano}-${mes}-${dia}`;
}

function Membros() {
  const navigate =
    useNavigate();

  const {
    pessoas,
    membrosCelula,
    celulas,
    eventos,

    adicionarMembroCelula,
    atualizarMembroCelula,
    transferirMembroCelula,
    excluirMembroCelula,
  } = useChamaFe();

  /* ========================================
     FORMULÁRIO
  ======================================== */

  const [
    mostrarFormulario,
    setMostrarFormulario,
  ] = useState(false);

  const [
    idEmEdicao,
    setIdEmEdicao,
  ] = useState<
    number | null
  >(null);

  const [
    pessoaId,
    setPessoaId,
  ] = useState("");

  const [
    celulaId,
    setCelulaId,
  ] = useState("");

  const [
    eventoOrigemId,
    setEventoOrigemId,
  ] = useState("");

  const [
    dataEntrada,
    setDataEntrada,
  ] = useState(
    obterDataHoje()
  );

  const [
    status,
    setStatus,
  ] = useState<
    "Ativo" | "Inativo"
  >("Ativo");

  const [
    dataSaida,
    setDataSaida,
  ] = useState("");

  /* ========================================
     VISUALIZAÇÃO
  ======================================== */

  const [
    membroVisualizado,
    setMembroVisualizado,
  ] = useState<
    MembroCelulaDetalhado | null
  >(null);

  /* ========================================
     TRANSFERÊNCIA
  ======================================== */

  const [
    membroTransferencia,
    setMembroTransferencia,
  ] = useState<
    MembroCelulaDetalhado | null
  >(null);

  const [
    novaCelulaId,
    setNovaCelulaId,
  ] = useState("");

  const [
    dataTransferencia,
    setDataTransferencia,
  ] = useState(
    obterDataHoje()
  );

  /* ========================================
     AUXILIARES
  ======================================== */

  function obterNomeCelula(
    id: number
  ) {
    return (
      celulas.find(
        (celula) =>
          celula.id === id
      )?.nome ??
      "Célula não encontrada"
    );
  }

  function obterNomeEvento(
    id:
      | number
      | null
  ) {
    if (id === null) {
      return "Não informado";
    }

    return (
      eventos.find(
        (evento) =>
          evento.id === id
      )?.nome ??
      "Evento não encontrado"
    );
  }

  function formatarData(
    data:
      | string
      | null
  ) {
    if (!data) {
      return "-";
    }

    const [
      ano,
      mes,
      dia,
    ] = data.split("-");

    return `${dia}/${mes}/${ano}`;
  }

  /* ========================================
     PESSOAS DISPONÍVEIS
  ======================================== */

  const pessoasComVinculoAtivo =
    new Set(
      membrosCelula
        .filter(
          (membro) =>
            membro.status ===
            "Ativo"
        )
        .map(
          (membro) =>
            membro.pessoaId
        )
    );

  const pessoasDisponiveis =
    pessoas.filter(
      (pessoa) =>
        !pessoasComVinculoAtivo.has(
          pessoa.id
        )
    );

  const pessoaSelecionada =
    pessoas.find(
      (pessoa) =>
        pessoa.id ===
        Number(
          pessoaId
        )
    );

  const celulasAtivas =
    celulas.filter(
      (celula) =>
        celula.status ===
        "Ativa"
    );

  /* ========================================
     ABRIR NOVO
  ======================================== */

  function limparFormulario() {
    setIdEmEdicao(
      null
    );

    setPessoaId("");

    setCelulaId("");

    setEventoOrigemId(
      ""
    );

    setDataEntrada(
      obterDataHoje()
    );

    setStatus(
      "Ativo"
    );

    setDataSaida("");
  }

  function abrirNovoMembro() {
    limparFormulario();

    if (
      pessoas.length === 0
    ) {
      window.alert(
        "Cadastre uma pessoa antes de criar um vínculo com uma célula."
      );

      return;
    }

    if (
      pessoasDisponiveis.length ===
      0
    ) {
      window.alert(
        "Todas as pessoas cadastradas já possuem vínculo ativo com uma célula."
      );

      return;
    }

    if (
      celulasAtivas.length ===
      0
    ) {
      window.alert(
        "É necessário possuir pelo menos uma célula ativa."
      );

      return;
    }

    setMostrarFormulario(
      true
    );
  }

  function fecharFormulario() {
    limparFormulario();

    setMostrarFormulario(
      false
    );
  }

  /* ========================================
     EDITAR
  ======================================== */

  function editarMembro(
    membro: MembroCelulaDetalhado
  ) {
    setIdEmEdicao(
      membro.id
    );

    setPessoaId(
      String(
        membro.pessoaId
      )
    );

    setCelulaId(
      String(
        membro.celulaId
      )
    );

    setEventoOrigemId(
      membro.eventoOrigemId ===
        null
        ? ""
        : String(
            membro.eventoOrigemId
          )
    );

    setDataEntrada(
      membro.dataEntrada
    );

    setStatus(
      membro.status
    );

    setDataSaida(
      membro.dataSaida ??
        ""
    );

    setMostrarFormulario(
      true
    );
  }

  /* ========================================
     ALTERAR STATUS
  ======================================== */

  function alterarStatus(
    novoStatus:
      | "Ativo"
      | "Inativo"
  ) {
    setStatus(
      novoStatus
    );

    if (
      novoStatus ===
      "Ativo"
    ) {
      setDataSaida("");
      return;
    }

    if (!dataSaida) {
      setDataSaida(
        obterDataHoje()
      );
    }
  }

  /* ========================================
     SALVAR
  ======================================== */

  function salvarMembro(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!pessoaId) {
      window.alert(
        "Selecione uma pessoa."
      );

      return;
    }

    if (!celulaId) {
      window.alert(
        "Selecione uma célula."
      );

      return;
    }

    let origem:
      | number
      | null = null;

    if (
      eventoOrigemId
    ) {
      origem =
        Number(
          eventoOrigemId
        );
    }

    const dados = {
      pessoaId:
        Number(
          pessoaId
        ),

      celulaId:
        Number(
          celulaId
        ),

      eventoOrigemId:
        origem,

      dataEntrada,

      status,

      dataSaida:
        status ===
        "Inativo"
          ? dataSaida
          : null,
    };

    const resultado =
      idEmEdicao !== null
        ? atualizarMembroCelula(
            idEmEdicao,
            dados
          )
        : adicionarMembroCelula(
            dados
          );

    if (
      !resultado.sucesso
    ) {
      window.alert(
        resultado.mensagem
      );

      return;
    }

    fecharFormulario();
  }

  /* ========================================
     TRANSFERIR
  ======================================== */

  function abrirTransferencia(
    membro: MembroCelulaDetalhado
  ) {
    if (
      membro.status !==
      "Ativo"
    ) {
      window.alert(
        "Somente membros ativos podem ser transferidos."
      );

      return;
    }

    const destinos =
      celulasAtivas.filter(
        (celula) =>
          celula.id !==
          membro.celulaId
      );

    if (
      destinos.length === 0
    ) {
      window.alert(
        "Não existe outra célula ativa disponível para transferência."
      );

      return;
    }

    setMembroTransferencia(
      membro
    );

    setNovaCelulaId("");

    setDataTransferencia(
      obterDataHoje()
    );
  }

  function fecharTransferencia() {
    setMembroTransferencia(
      null
    );

    setNovaCelulaId("");

    setDataTransferencia(
      obterDataHoje()
    );
  }

  function salvarTransferencia(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !membroTransferencia
    ) {
      return;
    }

    if (!novaCelulaId) {
      window.alert(
        "Selecione a nova célula."
      );

      return;
    }

    const resultado =
      transferirMembroCelula(
        membroTransferencia.id,

        Number(
          novaCelulaId
        ),

        dataTransferencia
      );

    if (
      !resultado.sucesso
    ) {
      window.alert(
        resultado.mensagem
      );

      return;
    }

    fecharTransferencia();
  }

  /* ========================================
     EXCLUIR
  ======================================== */

  function removerMembro(
    id: number
  ) {
    const confirmar =
      window.confirm(
        "Excluir remove definitivamente este registro do histórico. Use somente para corrigir um cadastro feito por engano. Deseja continuar?"
      );

    if (!confirmar) {
      return;
    }

    excluirMembroCelula(
      id
    );
  }

  /* ========================================
     INDICADORES
  ======================================== */

  const membrosAtivos =
    membrosCelula.filter(
      (membro) =>
        membro.status ===
        "Ativo"
    );

  const membrosInativos =
    membrosCelula.filter(
      (membro) =>
        membro.status ===
        "Inativo"
    );

  const pessoasComHistorico =
    new Set(
      membrosCelula.map(
        (membro) =>
          membro.pessoaId
      )
    ).size;

  const agora =
    new Date();

  const chaveMesAtual =
    `${agora.getFullYear()}-${String(
      agora.getMonth() + 1
    ).padStart(
      2,
      "0"
    )}`;

  const entradasMesAtual =
    membrosCelula.filter(
      (membro) =>
        membro.dataEntrada.slice(
          0,
          7
        ) ===
        chaveMesAtual
    ).length;

  return (
    <div className="membros-page">

      {/* CABEÇALHO */}

      <header className="membros-header">

        <div>

          <h1>
            Membros
          </h1>

          <p>
            Gerencie os vínculos
            das pessoas com as
            células.
          </p>

        </div>

        <div className="membros-header-acoes">

          <button
            type="button"
            className="membros-pessoas-button"
            onClick={() =>
              navigate(
                "/pessoas"
              )
            }
          >
            Pessoas
          </button>

          <button
            type="button"
            className="novo-membro-button"
            onClick={
              abrirNovoMembro
            }
          >
            + Novo membro
          </button>

        </div>

      </header>

      {/* RESUMO */}

      <section className="membros-resumo">

        <div className="membros-resumo-card">

          <span>
            Membros ativos
          </span>

          <strong>
            {
              membrosAtivos.length
            }
          </strong>

        </div>

        <div className="membros-resumo-card">

          <span>
            Vínculos encerrados
          </span>

          <strong>
            {
              membrosInativos.length
            }
          </strong>

        </div>

        <div className="membros-resumo-card">

          <span>
            Pessoas no histórico
          </span>

          <strong>
            {
              pessoasComHistorico
            }
          </strong>

        </div>

        <div className="membros-resumo-card">

          <span>
            Movimentações no mês
          </span>

          <strong>
            {
              entradasMesAtual
            }
          </strong>

        </div>

      </section>

      {/* FORMULÁRIO */}

      {mostrarFormulario && (
        <div className="membros-overlay">

          <div className="membros-formulario">

            <header className="membros-formulario-header">

              <div>

                <h2>
                  {idEmEdicao !==
                  null
                    ? "Editar vínculo"
                    : "Novo membro"}
                </h2>

                <p>
                  {idEmEdicao !==
                  null
                    ? "Edite os dados do vínculo."
                    : "Selecione uma pessoa já cadastrada."}
                </p>

              </div>

              <button
                type="button"
                className="membros-fechar"
                onClick={
                  fecharFormulario
                }
              >
                ×
              </button>

            </header>

            <form
              onSubmit={
                salvarMembro
              }
            >

              <div className="membros-campo">

                <label htmlFor="pessoaMembro">
                  Pessoa
                </label>

                <select
                  id="pessoaMembro"
                  value={
                    pessoaId
                  }
                  disabled={
                    idEmEdicao !==
                    null
                  }
                  onChange={(event) =>
                    setPessoaId(
                      event.target.value
                    )
                  }
                  required
                >

                  <option value="">
                    Selecione uma pessoa
                  </option>

                  {idEmEdicao !==
                  null &&
                  pessoaSelecionada && (
                    <option
                      value={
                        pessoaSelecionada.id
                      }
                    >
                      {
                        pessoaSelecionada.nome
                      }
                    </option>
                  )}

                  {idEmEdicao ===
                    null &&
                    pessoasDisponiveis.map(
                      (pessoa) => (
                        <option
                          key={
                            pessoa.id
                          }
                          value={
                            pessoa.id
                          }
                        >
                          {
                            pessoa.nome
                          }
                          {pessoa.telefone
                            ? ` — ${pessoa.telefone}`
                            : ""}
                        </option>
                      )
                    )}

                </select>

              </div>

              {pessoaSelecionada && (
                <div className="membros-pessoa-preview">

                  <div>

                    <span>
                      Nome
                    </span>

                    <strong>
                      {
                        pessoaSelecionada.nome
                      }
                    </strong>

                  </div>

                  <div>

                    <span>
                      Telefone
                    </span>

                    <strong>
                      {pessoaSelecionada.telefone ||
                        "Não informado"}
                    </strong>

                  </div>

                  <div>

                    <span>
                      E-mail
                    </span>

                    <strong>
                      {pessoaSelecionada.email ||
                        "Não informado"}
                    </strong>

                  </div>

                </div>
              )}

              <div className="membros-duas-colunas">

                <div className="membros-campo">

                  <label htmlFor="celulaMembro">
                    Célula
                  </label>

                  <select
                    id="celulaMembro"
                    value={
                      celulaId
                    }
                    disabled={
                      idEmEdicao !==
                      null
                    }
                    onChange={(event) =>
                      setCelulaId(
                        event.target.value
                      )
                    }
                    required
                  >

                    <option value="">
                      Selecione
                    </option>

                    {idEmEdicao !==
                      null &&
                      celulas
                        .filter(
                          (celula) =>
                            celula.id ===
                            Number(
                              celulaId
                            )
                        )
                        .map(
                          (celula) => (
                            <option
                              key={
                                celula.id
                              }
                              value={
                                celula.id
                              }
                            >
                              {
                                celula.nome
                              }
                            </option>
                          )
                        )}

                    {idEmEdicao ===
                      null &&
                      celulasAtivas.map(
                        (celula) => (
                          <option
                            key={
                              celula.id
                            }
                            value={
                              celula.id
                            }
                          >
                            {
                              celula.nome
                            }
                          </option>
                        )
                      )}

                  </select>

                  {idEmEdicao !==
                    null && (
                    <small>
                      Para mudar de
                      célula, utilize
                      Transferir.
                    </small>
                  )}

                </div>

                <div className="membros-campo">

                  <label htmlFor="entradaMembro">
                    Data de entrada
                  </label>

                  <input
                    id="entradaMembro"
                    type="date"
                    max={
                      obterDataHoje()
                    }
                    value={
                      dataEntrada
                    }
                    onChange={(event) =>
                      setDataEntrada(
                        event.target.value
                      )
                    }
                    required
                  />

                </div>

              </div>

              <div className="membros-campo">

                <label htmlFor="origemMembro">
                  Evento de origem
                </label>

                <select
                  id="origemMembro"
                  value={
                    eventoOrigemId
                  }
                  onChange={(event) =>
                    setEventoOrigemId(
                      event.target.value
                    )
                  }
                >

                  <option value="">
                    Não informado
                  </option>

                  {eventos.map(
                    (evento) => (
                      <option
                        key={
                          evento.id
                        }
                        value={
                          evento.id
                        }
                      >
                        {
                          evento.nome
                        }
                      </option>
                    )
                  )}

                </select>

              </div>

              {idEmEdicao !==
                null && (
                <div className="membros-duas-colunas">

                  <div className="membros-campo">

                    <label htmlFor="statusMembro">
                      Status
                    </label>

                    <select
                      id="statusMembro"
                      value={
                        status
                      }
                      disabled={
                        status ===
                        "Inativo"
                      }
                      onChange={(event) =>
                        alterarStatus(
                          event.target.value as
                            | "Ativo"
                            | "Inativo"
                        )
                      }
                    >

                      <option value="Ativo">
                        Ativo
                      </option>

                      <option value="Inativo">
                        Inativo
                      </option>

                    </select>

                  </div>

                  {status ===
                    "Inativo" && (
                    <div className="membros-campo">

                      <label htmlFor="saidaMembro">
                        Data de saída
                      </label>

                      <input
                        id="saidaMembro"
                        type="date"
                        min={
                          dataEntrada
                        }
                        max={
                          obterDataHoje()
                        }
                        value={
                          dataSaida
                        }
                        onChange={(event) =>
                          setDataSaida(
                            event.target.value
                          )
                        }
                        required
                      />

                    </div>
                  )}

                </div>
              )}

              <div className="membros-formulario-botoes">

                <button
                  type="button"
                  className="membros-cancelar"
                  onClick={
                    fecharFormulario
                  }
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="membros-salvar"
                >
                  {idEmEdicao !==
                  null
                    ? "Salvar alterações"
                    : "Criar vínculo"}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {/* TRANSFERÊNCIA */}

      {membroTransferencia && (
        <div className="membros-overlay">

          <div className="membros-formulario membros-transferencia-modal">

            <header className="membros-formulario-header">

              <div>

                <h2>
                  Transferir membro
                </h2>

                <p>
                  {
                    membroTransferencia.nome
                  }
                </p>

              </div>

              <button
                type="button"
                className="membros-fechar"
                onClick={
                  fecharTransferencia
                }
              >
                ×
              </button>

            </header>

            <div className="membros-transferencia-atual">

              <span>
                Célula atual
              </span>

              <strong>
                {obterNomeCelula(
                  membroTransferencia.celulaId
                )}
              </strong>

            </div>

            <form
              onSubmit={
                salvarTransferencia
              }
            >

              <div className="membros-campo">

                <label htmlFor="novaCelula">
                  Nova célula
                </label>

                <select
                  id="novaCelula"
                  value={
                    novaCelulaId
                  }
                  onChange={(event) =>
                    setNovaCelulaId(
                      event.target.value
                    )
                  }
                  required
                >

                  <option value="">
                    Selecione
                  </option>

                  {celulasAtivas
                    .filter(
                      (celula) =>
                        celula.id !==
                        membroTransferencia.celulaId
                    )
                    .map(
                      (celula) => (
                        <option
                          key={
                            celula.id
                          }
                          value={
                            celula.id
                          }
                        >
                          {
                            celula.nome
                          }
                        </option>
                      )
                    )}

                </select>

              </div>

              <div className="membros-campo">

                <label htmlFor="dataTransferencia">
                  Data da transferência
                </label>

                <input
                  id="dataTransferencia"
                  type="date"
                  min={
                    membroTransferencia.dataEntrada
                  }
                  max={
                    obterDataHoje()
                  }
                  value={
                    dataTransferencia
                  }
                  onChange={(event) =>
                    setDataTransferencia(
                      event.target.value
                    )
                  }
                  required
                />

              </div>

              <div className="membros-transferencia-info">

                O vínculo atual será
                encerrado nesta data e
                um novo vínculo será
                criado automaticamente
                na nova célula.

              </div>

              <div className="membros-formulario-botoes">

                <button
                  type="button"
                  className="membros-cancelar"
                  onClick={
                    fecharTransferencia
                  }
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="membros-salvar"
                >
                  Confirmar transferência
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {/* VISUALIZAÇÃO */}

      {membroVisualizado && (
        <div
          className="membros-overlay"
          onClick={() =>
            setMembroVisualizado(
              null
            )
          }
        >

          <div
            className="membros-visualizacao"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <header className="membros-visualizacao-header">

              <div>

                <span>
                  Detalhes do vínculo
                </span>

                <h2>
                  {
                    membroVisualizado.nome
                  }
                </h2>

              </div>

              <button
                type="button"
                className="membros-fechar"
                onClick={() =>
                  setMembroVisualizado(
                    null
                  )
                }
              >
                ×
              </button>

            </header>

            <div className="membros-status-area">

              <span
                className={
                  membroVisualizado.status ===
                  "Ativo"
                    ? "membro-status membro-status-ativo"
                    : "membro-status membro-status-inativo"
                }
              >
                {
                  membroVisualizado.status
                }
              </span>

            </div>

            <div className="membros-detalhes">

              <div>

                <span>
                  Telefone
                </span>

                <strong>
                  {membroVisualizado.telefone ||
                    "Não informado"}
                </strong>

              </div>

              <div>

                <span>
                  E-mail
                </span>

                <strong>
                  {membroVisualizado.email ||
                    "Não informado"}
                </strong>

              </div>

              <div>

                <span>
                  Célula
                </span>

                <strong>
                  {obterNomeCelula(
                    membroVisualizado.celulaId
                  )}
                </strong>

              </div>

              <div>

                <span>
                  Origem
                </span>

                <strong>
                  {obterNomeEvento(
                    membroVisualizado.eventoOrigemId
                  )}
                </strong>

              </div>

              <div>

                <span>
                  Entrada
                </span>

                <strong>
                  {formatarData(
                    membroVisualizado.dataEntrada
                  )}
                </strong>

              </div>

              <div>

                <span>
                  Saída
                </span>

                <strong>
                  {formatarData(
                    membroVisualizado.dataSaida
                  )}
                </strong>

              </div>

            </div>

            <footer className="membros-visualizacao-footer">

              <button
                type="button"
                className="membros-voltar"
                onClick={() =>
                  setMembroVisualizado(
                    null
                  )
                }
              >
                Fechar
              </button>

              {membroVisualizado.status ===
                "Ativo" && (
                <button
                  type="button"
                  className="membros-transferir-modal"
                  onClick={() => {
                    const membro =
                      membroVisualizado;

                    setMembroVisualizado(
                      null
                    );

                    abrirTransferencia(
                      membro
                    );
                  }}
                >
                  Transferir
                </button>
              )}

              <button
                type="button"
                className="membros-editar-modal"
                onClick={() => {
                  const membro =
                    membroVisualizado;

                  setMembroVisualizado(
                    null
                  );

                  editarMembro(
                    membro
                  );
                }}
              >
                Editar
              </button>

            </footer>

          </div>

        </div>
      )}

      {/* TABELA */}

      <section className="membros-card">

        <div className="membros-card-header">

          <div>

            <h2>
              Histórico de membros
            </h2>

            <p>
              Vínculos atuais e
              anteriores.
            </p>

          </div>

          <span>
            {
              membrosCelula.length
            }{" "}
            registro(s)
          </span>

        </div>

        {membrosCelula.length ===
        0 ? (

          <div className="membros-empty">

            <h3>
              Nenhum vínculo cadastrado
            </h3>

            <p>
              Selecione uma pessoa
              cadastrada e vincule-a
              a uma célula.
            </p>

          </div>

        ) : (

          <div className="membros-table-container">

            <table className="membros-table">

              <thead>

                <tr>
                  <th>Pessoa</th>
                  <th>Telefone</th>
                  <th>Célula</th>
                  <th>Entrada</th>
                  <th>Saída</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>

              </thead>

              <tbody>

                {membrosCelula.map(
                  (membro) => (

                    <tr
                      key={
                        membro.id
                      }
                    >

                      <td>
                        <strong>
                          {
                            membro.nome
                          }
                        </strong>
                      </td>

                      <td>
                        {membro.telefone ||
                          "-"}
                      </td>

                      <td>
                        {obterNomeCelula(
                          membro.celulaId
                        )}
                      </td>

                      <td>
                        {formatarData(
                          membro.dataEntrada
                        )}
                      </td>

                      <td>
                        {formatarData(
                          membro.dataSaida
                        )}
                      </td>

                      <td>

                        <span
                          className={
                            membro.status ===
                            "Ativo"
                              ? "membro-status membro-status-ativo"
                              : "membro-status membro-status-inativo"
                          }
                        >
                          {
                            membro.status
                          }
                        </span>

                      </td>

                      <td>

                        <div className="membros-acoes">

                          <button
                            type="button"
                            className="membros-ver"
                            onClick={() =>
                              setMembroVisualizado(
                                membro
                              )
                            }
                          >
                            Ver
                          </button>

                          {membro.status ===
                            "Ativo" && (
                            <button
                              type="button"
                              className="membros-transferir"
                              onClick={() =>
                                abrirTransferencia(
                                  membro
                                )
                              }
                            >
                              Transferir
                            </button>
                          )}

                          <button
                            type="button"
                            className="membros-editar"
                            onClick={() =>
                              editarMembro(
                                membro
                              )
                            }
                          >
                            Editar
                          </button>

                          <button
                            type="button"
                            className="membros-excluir"
                            onClick={() =>
                              removerMembro(
                                membro.id
                              )
                            }
                          >
                            Excluir
                          </button>

                        </div>

                      </td>

                    </tr>

                  )
                )}

              </tbody>

            </table>

          </div>

        )}

      </section>

    </div>
  );
}

export default Membros;