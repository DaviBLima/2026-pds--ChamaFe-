import { useState } from "react";
import type { FormEvent } from "react";

import {
  useChamaFe,
  TIPOS_EVENTO,
  STATUS_EVENTO,
  type Evento,
  type TipoEvento,
  type StatusEvento,
} from "../contexts/ChamaFeContext";

import "./Eventos.css";

function hojeBrasilia(): string {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const valor = (tipo: string) => partes.find(p => p.type === tipo)?.value ?? '';
  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}
function inscricaoExpirada(status: string, inicio: string): boolean {
  return status === 'Inscrições abertas' && Boolean(inicio) && inicio < hojeBrasilia();
}

function Eventos() {
  const {
    eventos,
    campistas,
    escalas,

    adicionarEvento,
    atualizarEvento,

    excluirEvento:
      excluirEventoContext,
  } = useChamaFe();

  const [
    mostrarFormulario,
    setMostrarFormulario,
  ] = useState(false);

  const [
    eventoVisualizado,
    setEventoVisualizado,
  ] = useState<
    Evento | null
  >(null);

  const [
    idEmEdicao,
    setIdEmEdicao,
  ] = useState<
    number | null
  >(null);

  const [
    nome,
    setNome,
  ] = useState("");

  const [
    tipoEvento,
    setTipoEvento,
  ] = useState<TipoEvento>(
    "Acampamento"
  );

  const [
    dataInicio,
    setDataInicio,
  ] = useState("");

  const [
    dataFim,
    setDataFim,
  ] = useState("");

  const [
    limiteParticipantes,
    setLimiteParticipantes,
  ] = useState("50");

  const [
    status,
    setStatus,
  ] = useState<StatusEvento>(
    "Planejamento"
  );

  /* ========================================
     AUXILIARES
  ======================================== */

  function formatarData(
    data: string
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

  function contarCampistas(
    eventoId: number
  ) {
    return campistas.filter(
      (campista) =>
        campista.eventoId ===
        eventoId
    ).length;
  }

  function contarAprovados(
    eventoId: number
  ) {
    return campistas.filter(
      (campista) =>
        campista.eventoId ===
          eventoId &&
        campista.statusInscricao ===
          "Aprovado"
    ).length;
  }

  function contarServos(
    eventoId: number
  ) {
    return new Set(
      escalas
        .filter(
          (escala) =>
            escala.eventoId ===
            eventoId
        )
        .map(
          (escala) =>
            escala.servoId
        )
    ).size;
  }

  /* ========================================
     FORMULÁRIO
  ======================================== */

  function limparFormulario() {
    setIdEmEdicao(
      null
    );

    setNome("");

    setTipoEvento(
      "Acampamento"
    );

    setDataInicio("");

    setDataFim("");

    setLimiteParticipantes(
      "50"
    );

    setStatus(
      "Planejamento"
    );
  }

  function abrirNovoEvento() {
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

  function editarEvento(
    evento: Evento
  ) {
    setIdEmEdicao(
      evento.id
    );

    setNome(
      evento.nome
    );

    setTipoEvento(
      evento.tipoEvento
    );

    setDataInicio(
      evento.dataInicio
    );

    setDataFim(
      evento.dataFim
    );

    setLimiteParticipantes(
      String(
        evento.limiteParticipantes
      )
    );

    setStatus(
      evento.status
    );

    setMostrarFormulario(
      true
    );
  }

  /* ========================================
     SALVAR
  ======================================== */

  function salvarEvento(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const limite =
      Number(
        limiteParticipantes
      );

    if (
      !nome.trim()
    ) {
      window.alert(
        "Informe o nome do evento."
      );

      return;
    }

    if (
      !dataInicio ||
      !dataFim
    ) {
      window.alert(
        "Informe as datas de início e fim."
      );

      return;
    }

    if (
      dataFim <
      dataInicio
    ) {
      window.alert(
        "A data final não pode ser anterior à data inicial."
      );

      return;
    }

    if (
      !Number.isInteger(
        limite
      ) ||
      limite <= 0
    ) {
      window.alert(
        "O limite de participantes deve ser um número inteiro maior que zero."
      );

      return;
    }

    if (inscricaoExpirada(status, dataInicio)) {
      window.alert('A data deste evento já passou. Escolha uma nova data inicial ou altere o status antes de salvar.');
      return;
    }

    const dadosEvento = {
      nome:
        nome.trim(),

      tipoEvento,

      dataInicio,

      dataFim,

      limiteParticipantes:
        limite,

      status,
    };

    const resultado =
      idEmEdicao !==
      null
        ? atualizarEvento(
            idEmEdicao,
            dadosEvento
          )
        : adicionarEvento(
            dadosEvento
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
     EXCLUIR
  ======================================== */

  function removerEvento(
    id: number
  ) {
    const confirmar =
      window.confirm(
        "Deseja excluir este evento? Eventos com campistas, equipes ou histórico de membros não poderão ser excluídos."
      );

    if (!confirmar) {
      return;
    }

    const resultado =
      excluirEventoContext(
        id
      );

    window.alert(
      resultado.mensagem
    );
  }

  /* ========================================
     INDICADORES
  ======================================== */

  const eventosPlanejamento =
    eventos.filter(
      (evento) =>
        evento.status ===
        "Planejamento"
    ).length;

  const eventosAbertos =
    eventos.filter(
      (evento) =>
        evento.status ===
        "Inscrições abertas" && !inscricaoExpirada(evento.status, evento.dataInicio)
    ).length;

  const eventosEmAndamento =
    eventos.filter(
      (evento) =>
        evento.status ===
        "Em andamento"
    ).length;

  return (
    <div className="eventos-page">

      {/* CABEÇALHO */}

      <header className="eventos-header">

        <div>

          <span className="eventos-subtitulo">
            Gestão
          </span>

          <h1>
            Eventos
          </h1>

          <p>
            Gerencie acampamentos,
            retiros, formações,
            vigílias e os demais
            eventos da paróquia.
          </p>

        </div>

        <button
          type="button"
          className="novo-evento-button"
          onClick={
            abrirNovoEvento
          }
        >
          + Novo evento
        </button>

      </header>

      {eventos.some(evento => inscricaoExpirada(evento.status, evento.dataInicio)) && (
        <p role="alert" className="eventos-aviso-prazo">
          Existem eventos com data passada e status “Inscrições abertas”.
          As inscrições não estão disponíveis; revise a data ou o status desses eventos.
        </p>
      )}

      {/* RESUMO */}

      <section className="eventos-resumo">

        <div className="eventos-resumo-card">

          <span>
            Eventos cadastrados
          </span>

          <strong>
            {eventos.length}
          </strong>

        </div>

        <div className="eventos-resumo-card">

          <span>
            Em planejamento
          </span>

          <strong>
            {
              eventosPlanejamento
            }
          </strong>

        </div>

        <div className="eventos-resumo-card">

          <span>
            Inscrições abertas
          </span>

          <strong>
            {
              eventosAbertos
            }
          </strong>

        </div>

        <div className="eventos-resumo-card">

          <span>
            Em andamento
          </span>

          <strong>
            {
              eventosEmAndamento
            }
          </strong>

        </div>

      </section>

      {/* FORMULÁRIO */}

      {mostrarFormulario && (
        <div className="eventos-overlay">

          <div className="eventos-modal">

            <header className="eventos-modal-header">

              <div>

                <h2>
                  {idEmEdicao !==
                  null
                    ? "Editar evento"
                    : "Novo evento"}
                </h2>

                <p>
                  Preencha os dados
                  do evento.
                </p>

              </div>

              <button
                type="button"
                className="eventos-fechar"
                onClick={
                  fecharFormulario
                }
              >
                ×
              </button>

            </header>

            <form
              onSubmit={
                salvarEvento
              }
            >
              {inscricaoExpirada(status, dataInicio) && (
                <p role="alert" className="eventos-aviso-prazo">
                  Não é possível deixar as inscrições abertas com a data inicial passada.
                  Escolha uma data a partir de hoje ou outro status.
                </p>
              )}

              <div className="eventos-campo">

                <label htmlFor="nomeEvento">
                  Nome do evento
                </label>

                <input
                  id="nomeEvento"
                  type="text"
                  value={nome}
                  onChange={(event) =>
                    setNome(
                      event.target.value
                    )
                  }
                  placeholder="Ex: FAC 2027"
                  required
                />

              </div>

              <div className="eventos-duas-colunas">

                <div className="eventos-campo">

                  <label htmlFor="tipoEvento">
                    Tipo de evento
                  </label>

                  <select
                    id="tipoEvento"
                    value={
                      tipoEvento
                    }
                    onChange={(event) =>
                      setTipoEvento(
                        event.target
                          .value as TipoEvento
                      )
                    }
                    required
                  >

                    {TIPOS_EVENTO.map(
                      (tipo) => (
                        <option
                          key={
                            tipo
                          }
                          value={
                            tipo
                          }
                        >
                          {tipo}
                        </option>
                      )
                    )}

                  </select>

                </div>

                <div className="eventos-campo">

                  <label htmlFor="statusEvento">
                    Status
                  </label>

                  <select
                    id="statusEvento"
                    value={
                      status
                    }
                    onChange={(event) =>
                      setStatus(
                        event.target
                          .value as StatusEvento
                      )
                    }
                    required
                  >

                    {STATUS_EVENTO.map(
                      (statusDisponivel) => (
                        <option
                          key={
                            statusDisponivel
                          }
                          value={
                            statusDisponivel
                          }
                        >
                          {
                            statusDisponivel
                          }
                        </option>
                      )
                    )}

                  </select>

                </div>

              </div>

              <div className="eventos-duas-colunas">

                <div className="eventos-campo">

                  <label htmlFor="inicioEvento">
                    Data de início
                  </label>

                  <input
                    id="inicioEvento"
                    type="date"
                    value={
                      dataInicio
                    }
                    onChange={(event) =>
                      setDataInicio(
                        event.target.value
                      )
                    }
                    required
                  />

                </div>

                <div className="eventos-campo">

                  <label htmlFor="fimEvento">
                    Data de término
                  </label>

                  <input
                    id="fimEvento"
                    type="date"
                    min={
                      dataInicio ||
                      undefined
                    }
                    value={
                      dataFim
                    }
                    onChange={(event) =>
                      setDataFim(
                        event.target.value
                      )
                    }
                    required
                  />

                </div>

              </div>

              <div className="eventos-campo">

                <label htmlFor="limiteEvento">
                  Limite de participantes
                </label>

                <input
                  id="limiteEvento"
                  type="number"
                  min="1"
                  step="1"
                  value={
                    limiteParticipantes
                  }
                  onChange={(event) =>
                    setLimiteParticipantes(
                      event.target.value
                    )
                  }
                  required
                />

                <small>
                  Para eventos do tipo
                  Acampamento, esse
                  limite também controla
                  a quantidade máxima
                  de campistas aprovados.
                </small>

              </div>

              <div className="eventos-modal-botoes">

                <button
                  type="button"
                  className="eventos-cancelar"
                  onClick={
                    fecharFormulario
                  }
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="eventos-salvar"
                >
                  {idEmEdicao !==
                  null
                    ? "Salvar alterações"
                    : "Salvar evento"}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {/* VISUALIZAÇÃO */}

      {eventoVisualizado && (
        <div
          className="eventos-overlay"
          onClick={() =>
            setEventoVisualizado(
              null
            )
          }
        >

          <div
            className="eventos-visualizacao"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <header className="eventos-modal-header">

              <div>

                <span className="eventos-subtitulo">
                  {
                    eventoVisualizado.tipoEvento
                  }
                </span>

                <h2>
                  {
                    eventoVisualizado.nome
                  }
                </h2>

              </div>

              <button
                type="button"
                className="eventos-fechar"
                onClick={() =>
                  setEventoVisualizado(
                    null
                  )
                }
              >
                ×
              </button>

            </header>

            <div className="eventos-detalhes">

              <div>

                <span>
                  Tipo
                </span>

                <strong>
                  {
                    eventoVisualizado.tipoEvento
                  }
                </strong>

              </div>

              <div>

                <span>
                  Status
                </span>

                <strong>
                  {
                    eventoVisualizado.status
                  }
                </strong>

              </div>

              <div>

                <span>
                  Início
                </span>

                <strong>
                  {formatarData(
                    eventoVisualizado.dataInicio
                  )}
                </strong>

              </div>

              <div>

                <span>
                  Término
                </span>

                <strong>
                  {formatarData(
                    eventoVisualizado.dataFim
                  )}
                </strong>

              </div>

              <div>

                <span>
                  Limite
                </span>

                <strong>
                  {
                    eventoVisualizado.limiteParticipantes
                  }
                </strong>

              </div>

              <div>

                <span>
                  Servos escalados
                </span>

                <strong>
                  {contarServos(
                    eventoVisualizado.id
                  )}
                </strong>

              </div>

              {eventoVisualizado.tipoEvento ===
                "Acampamento" && (
                <>
                  <div>

                    <span>
                      Campistas
                    </span>

                    <strong>
                      {contarCampistas(
                        eventoVisualizado.id
                      )}
                    </strong>

                  </div>

                  <div>

                    <span>
                      Aprovados
                    </span>

                    <strong>
                      {contarAprovados(
                        eventoVisualizado.id
                      )}
                    </strong>

                  </div>
                </>
              )}

            </div>

            <footer className="eventos-visualizacao-footer">

              <button
                type="button"
                className="eventos-cancelar"
                onClick={() =>
                  setEventoVisualizado(
                    null
                  )
                }
              >
                Fechar
              </button>

              <button
                type="button"
                className="eventos-salvar"
                onClick={() => {
                  const evento =
                    eventoVisualizado;

                  setEventoVisualizado(
                    null
                  );

                  editarEvento(
                    evento
                  );
                }}
              >
                Editar evento
              </button>

            </footer>

          </div>

        </div>
      )}

      {/* LISTAGEM */}

      <section className="eventos-card">

        <div className="eventos-card-header">

          <h2>
            Eventos cadastrados
          </h2>

          <span>
            {eventos.length}{" "}
            registro(s)
          </span>

        </div>

        {eventos.length ===
        0 ? (

          <div className="eventos-empty">

            <h3>
              Nenhum evento cadastrado
            </h3>

            <p>
              Cadastre o primeiro
              evento da paróquia.
            </p>

          </div>

        ) : (

          <div className="eventos-table-container">

            <table className="eventos-table">

              <thead>

                <tr>
                  <th>Evento</th>
                  <th>Tipo</th>
                  <th>Período</th>
                  <th>Limite</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>

              </thead>

              <tbody>

                {eventos.map(
                  (evento) => (

                    <tr
                      key={
                        evento.id
                      }
                    >

                      <td>

                        <strong>
                          {
                            evento.nome
                          }
                        </strong>

                      </td>

                      <td>

                        <span className="evento-tipo">
                          {
                            evento.tipoEvento
                          }
                        </span>

                      </td>

                      <td>
                        {formatarData(
                          evento.dataInicio
                        )}
                        {" até "}
                        {formatarData(
                          evento.dataFim
                        )}
                      </td>

                      <td>
                        {
                          evento.limiteParticipantes
                        }
                      </td>

                      <td>

                        <span
                          className={`evento-status evento-status-${evento.status
                            .toLowerCase()
                            .normalize("NFD")
                            .replace(
                              /[\u0300-\u036f]/g,
                              ""
                            )
                            .replace(
                              /\s+/g,
                              "-"
                            )}`}
                        >
                          {
                            evento.status
                          }
                        </span>
                        {inscricaoExpirada(evento.status, evento.dataInicio) && (
                          <p className="eventos-aviso-prazo">Inscrições encerradas pela data; revisar situação.</p>
                        )}

                      </td>

                      <td>

                        <div className="eventos-acoes">

                          <button
                            type="button"
                            className="evento-ver"
                            onClick={() =>
                              setEventoVisualizado(
                                evento
                              )
                            }
                          >
                            Ver
                          </button>

                          <button
                            type="button"
                            className="evento-editar"
                            onClick={() =>
                              editarEvento(
                                evento
                              )
                            }
                          >
                            Editar
                          </button>

                          <button
                            type="button"
                            className="evento-excluir"
                            onClick={() =>
                              removerEvento(
                                evento.id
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

export default Eventos;