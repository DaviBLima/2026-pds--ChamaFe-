import { useState } from "react";
import type { FormEvent } from "react";

import {
  useChamaFe,
  type Celula,
} from "../contexts/ChamaFeContext";

import "./Celulas.css";

function Celulas() {
  const {
    celulas,
    membrosCelula,

    adicionarCelula,
    atualizarCelula,

    excluirCelula:
      excluirCelulaContext,
  } = useChamaFe();

  const [
    mostrarFormulario,
    setMostrarFormulario,
  ] = useState(false);

  const [
    celulaVisualizada,
    setCelulaVisualizada,
  ] = useState<Celula | null>(
    null
  );

  const [
    idEmEdicao,
    setIdEmEdicao,
  ] = useState<number | null>(
    null
  );

  const [
    nome,
    setNome,
  ] = useState("");

  const [
    lider,
    setLider,
  ] = useState("");

  const [
    supervisor,
    setSupervisor,
  ] = useState("");

  const [
    regiao,
    setRegiao,
  ] = useState("");

  const [
    status,
    setStatus,
  ] = useState<
    "Ativa" | "Inativa"
  >("Ativa");

  /* ========================================
     CONTADORES
  ======================================== */

  function contarMembrosAtivos(
    celulaId: number
  ) {
    return membrosCelula.filter(
      (membro) =>
        membro.celulaId ===
          celulaId &&
        membro.status ===
          "Ativo"
    ).length;
  }

  function contarHistorico(
    celulaId: number
  ) {
    return membrosCelula.filter(
      (membro) =>
        membro.celulaId ===
        celulaId
    ).length;
  }

  /* ========================================
     FORMULÁRIO
  ======================================== */

  function limparFormulario() {
    setNome("");
    setLider("");
    setSupervisor("");
    setRegiao("");
    setStatus("Ativa");
    setIdEmEdicao(null);
  }

  function abrirNovaCelula() {
    limparFormulario();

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

  function editarCelula(
    celula: Celula
  ) {
    setIdEmEdicao(
      celula.id
    );

    setNome(
      celula.nome
    );

    setLider(
      celula.lider
    );

    setSupervisor(
      celula.supervisor
    );

    setRegiao(
      celula.regiao
    );

    setStatus(
      celula.status
    );

    setMostrarFormulario(
      true
    );
  }

  /* ========================================
     SALVAR
  ======================================== */

  function salvarCelula(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const nomeLimpo =
      nome.trim();

    const liderLimpo =
      lider.trim();

    const supervisorLimpo =
      supervisor.trim();

    const regiaoLimpa =
      regiao.trim();

    if (!nomeLimpo) {
      window.alert(
        "Informe o nome da célula."
      );

      return;
    }

    if (!liderLimpo) {
      window.alert(
        "Informe o líder da célula."
      );

      return;
    }

    if (!supervisorLimpo) {
      window.alert(
        "Informe o supervisor da célula."
      );

      return;
    }

    if (!regiaoLimpa) {
      window.alert(
        "Informe a região da célula."
      );

      return;
    }

    const nomeJaExiste =
      celulas.some(
        (celula) =>
          celula.nome
            .trim()
            .toLowerCase() ===
            nomeLimpo.toLowerCase() &&
          celula.id !==
            idEmEdicao
      );

    if (nomeJaExiste) {
      window.alert(
        "Já existe uma célula cadastrada com este nome."
      );

      return;
    }

    /*
      Não permitir desativar uma
      célula com membros ativos.
    */

    if (
      idEmEdicao !== null &&
      status === "Inativa"
    ) {
      const ativos =
        contarMembrosAtivos(
          idEmEdicao
        );

      if (ativos > 0) {
        window.alert(
          `Esta célula ainda possui ${ativos} membro(s) ativo(s). Transfira ou inative esses membros antes de desativar a célula.`
        );

        return;
      }
    }

    const dadosCelula = {
      nome:
        nomeLimpo,

      lider:
        liderLimpo,

      supervisor:
        supervisorLimpo,

      regiao:
        regiaoLimpa,

      status,
    };

    if (
      idEmEdicao !== null
    ) {
      atualizarCelula(
        idEmEdicao,
        dadosCelula
      );
    } else {
      adicionarCelula(
        dadosCelula
      );
    }

    limparFormulario();

    setMostrarFormulario(
      false
    );
  }

  /* ========================================
     EXCLUIR
  ======================================== */

  function excluirCelula(
    id: number
  ) {
    const confirmar =
      window.confirm(
        "Tem certeza que deseja excluir esta célula?"
      );

    if (!confirmar) {
      return;
    }

    const resultado =
      excluirCelulaContext(
        id
      );

    window.alert(
      resultado.mensagem
    );
  }

  /* ========================================
     INDICADORES
  ======================================== */

  const celulasAtivas =
    celulas.filter(
      (celula) =>
        celula.status ===
        "Ativa"
    );

  const celulasInativas =
    celulas.filter(
      (celula) =>
        celula.status ===
        "Inativa"
    );

  const idsCelulasAtivas =
    new Set(
      celulasAtivas.map(
        (celula) =>
          celula.id
      )
    );

  const membrosAtivos =
    membrosCelula.filter(
      (membro) =>
        membro.status ===
        "Ativo"
    );

  const membrosAtivosEmCelulasAtivas =
    membrosAtivos.filter(
      (membro) =>
        idsCelulasAtivas.has(
          membro.celulaId
        )
    ).length;

  const mediaMembros =
    celulasAtivas.length ===
    0
      ? 0
      : membrosAtivosEmCelulasAtivas /
        celulasAtivas.length;

  return (
    <div className="celulas-page">

      <header className="celulas-header">

        <div>
          <h1>
            Células
          </h1>

          <p>
            Cadastre e gerencie as
            células da paróquia.
          </p>
        </div>

        <button
          type="button"
          className="nova-celula-button"
          onClick={
            abrirNovaCelula
          }
        >
          + Nova célula
        </button>

      </header>

      <section className="celulas-resumo">

        <div className="celulas-resumo-card">
          <span>
            Células ativas
          </span>

          <strong>
            {
              celulasAtivas.length
            }
          </strong>
        </div>

        <div className="celulas-resumo-card">
          <span>
            Células inativas
          </span>

          <strong>
            {
              celulasInativas.length
            }
          </strong>
        </div>

        <div className="celulas-resumo-card">
          <span>
            Membros ativos
          </span>

          <strong>
            {
              membrosAtivos.length
            }
          </strong>
        </div>

        <div className="celulas-resumo-card">
          <span>
            Média por célula ativa
          </span>

          <strong>
            {mediaMembros.toFixed(
              1
            )}
          </strong>
        </div>

      </section>

      {/* FORMULÁRIO */}

      {mostrarFormulario && (
        <div className="celulas-overlay">

          <div className="celulas-formulario">

            <header className="celulas-formulario-header">

              <div>

                <h2>
                  {idEmEdicao !== null
                    ? "Editar célula"
                    : "Nova célula"}
                </h2>

                <p>
                  Preencha os dados
                  da célula.
                </p>

              </div>

              <button
                type="button"
                className="celulas-fechar"
                onClick={
                  fecharFormulario
                }
              >
                ×
              </button>

            </header>

            <form
              onSubmit={
                salvarCelula
              }
            >

              <div className="celulas-campo">

                <label htmlFor="nomeCelula">
                  Nome da célula
                </label>

                <input
                  id="nomeCelula"
                  type="text"
                  value={nome}
                  onChange={(event) =>
                    setNome(
                      event.target.value
                    )
                  }
                  required
                />

              </div>

              <div className="celulas-duas-colunas">

                <div className="celulas-campo">

                  <label htmlFor="liderCelula">
                    Líder
                  </label>

                  <input
                    id="liderCelula"
                    type="text"
                    value={lider}
                    onChange={(event) =>
                      setLider(
                        event.target.value
                      )
                    }
                    required
                  />

                </div>

                <div className="celulas-campo">

                  <label htmlFor="supervisorCelula">
                    Supervisor
                  </label>

                  <input
                    id="supervisorCelula"
                    type="text"
                    value={
                      supervisor
                    }
                    onChange={(event) =>
                      setSupervisor(
                        event.target.value
                      )
                    }
                    required
                  />

                </div>

              </div>

              <div className="celulas-duas-colunas">

                <div className="celulas-campo">

                  <label htmlFor="regiaoCelula">
                    Região
                  </label>

                  <input
                    id="regiaoCelula"
                    type="text"
                    value={regiao}
                    onChange={(event) =>
                      setRegiao(
                        event.target.value
                      )
                    }
                    required
                  />

                </div>

                <div className="celulas-campo">

                  <label htmlFor="statusCelula">
                    Status
                  </label>

                  <select
                    id="statusCelula"
                    value={status}
                    onChange={(event) =>
                      setStatus(
                        event.target.value as
                          | "Ativa"
                          | "Inativa"
                      )
                    }
                  >

                    <option value="Ativa">
                      Ativa
                    </option>

                    <option value="Inativa">
                      Inativa
                    </option>

                  </select>

                </div>

              </div>

              <div className="celulas-formulario-botoes">

                <button
                  type="button"
                  className="celulas-cancelar"
                  onClick={
                    fecharFormulario
                  }
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="celulas-salvar"
                >
                  {idEmEdicao !== null
                    ? "Salvar alterações"
                    : "Salvar célula"}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {/* VISUALIZAÇÃO */}

      {celulaVisualizada && (
        <div
          className="celulas-overlay"
          onClick={() =>
            setCelulaVisualizada(
              null
            )
          }
        >

          <div
            className="celulas-visualizacao"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <header className="celulas-visualizacao-header">

              <div>

                <span>
                  Detalhes da célula
                </span>

                <h2>
                  {
                    celulaVisualizada.nome
                  }
                </h2>

              </div>

              <button
                type="button"
                className="celulas-fechar"
                onClick={() =>
                  setCelulaVisualizada(
                    null
                  )
                }
              >
                ×
              </button>

            </header>

            <div className="celulas-status-area">

              <span
                className={
                  celulaVisualizada.status ===
                  "Ativa"
                    ? "celula-status celula-status-ativa"
                    : "celula-status celula-status-inativa"
                }
              >
                {
                  celulaVisualizada.status
                }
              </span>

            </div>

            <div className="celulas-detalhes">

              <div>
                <span>
                  Líder
                </span>

                <strong>
                  {
                    celulaVisualizada.lider
                  }
                </strong>
              </div>

              <div>
                <span>
                  Supervisor
                </span>

                <strong>
                  {
                    celulaVisualizada.supervisor
                  }
                </strong>
              </div>

              <div>
                <span>
                  Região
                </span>

                <strong>
                  {
                    celulaVisualizada.regiao
                  }
                </strong>
              </div>

              <div>
                <span>
                  Membros ativos
                </span>

                <strong>
                  {contarMembrosAtivos(
                    celulaVisualizada.id
                  )}
                </strong>
              </div>

              <div>
                <span>
                  Histórico total
                </span>

                <strong>
                  {contarHistorico(
                    celulaVisualizada.id
                  )}
                </strong>
              </div>

            </div>

            <footer className="celulas-visualizacao-footer">

              <button
                type="button"
                className="celulas-voltar"
                onClick={() =>
                  setCelulaVisualizada(
                    null
                  )
                }
              >
                Fechar
              </button>

              <button
                type="button"
                className="celulas-editar-modal"
                onClick={() => {
                  const celula =
                    celulaVisualizada;

                  setCelulaVisualizada(
                    null
                  );

                  editarCelula(
                    celula
                  );
                }}
              >
                Editar célula
              </button>

            </footer>

          </div>

        </div>
      )}

      {/* TABELA */}

      <section className="celulas-card">

        <div className="celulas-card-header">

          <h2>
            Células cadastradas
          </h2>

          <span>
            {celulas.length}{" "}
            registro(s)
          </span>

        </div>

        {celulas.length === 0 ? (

          <div className="celulas-empty">

            <h3>
              Nenhuma célula cadastrada
            </h3>

            <p>
              As células aparecerão
              aqui.
            </p>

          </div>

        ) : (

          <div className="celulas-table-container">

            <table className="celulas-table">

              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Líder</th>
                  <th>Supervisor</th>
                  <th>Região</th>
                  <th>Membros ativos</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>

              <tbody>

                {celulas.map(
                  (celula) => (

                    <tr
                      key={
                        celula.id
                      }
                    >

                      <td>
                        {celula.nome}
                      </td>

                      <td>
                        {celula.lider}
                      </td>

                      <td>
                        {
                          celula.supervisor
                        }
                      </td>

                      <td>
                        {celula.regiao}
                      </td>

                      <td>
                        {contarMembrosAtivos(
                          celula.id
                        )}
                      </td>

                      <td>

                        <span
                          className={
                            celula.status ===
                            "Ativa"
                              ? "celula-status celula-status-ativa"
                              : "celula-status celula-status-inativa"
                          }
                        >
                          {
                            celula.status
                          }
                        </span>

                      </td>

                      <td>

                        <div className="celulas-acoes">

                          <button
                            type="button"
                            className="celulas-ver"
                            onClick={() =>
                              setCelulaVisualizada(
                                celula
                              )
                            }
                          >
                            Ver
                          </button>

                          <button
                            type="button"
                            className="celulas-editar"
                            onClick={() =>
                              editarCelula(
                                celula
                              )
                            }
                          >
                            Editar
                          </button>

                          <button
                            type="button"
                            className="celulas-excluir"
                            onClick={() =>
                              excluirCelula(
                                celula.id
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

export default Celulas;