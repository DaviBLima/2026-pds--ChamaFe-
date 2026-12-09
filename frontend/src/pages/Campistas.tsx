import { useState } from "react";
import type { FormEvent } from "react";

import {
  useNavigate,
} from "react-router";

import {
  useChamaFe,
  type CampistaDetalhado,
} from "../contexts/ChamaFeContext";

import "./Campistas.css";

function Campistas() {
  const navigate =
    useNavigate();

  const {
    pessoas,
    eventos,
    campistas,

    adicionarCampista,
    atualizarCampista,
    excluirCampista,
  } = useChamaFe();

  const [
    mostrarFormulario,
    setMostrarFormulario,
  ] = useState(false);

  const [
    campistaVisualizado,
    setCampistaVisualizado,
  ] = useState<
    CampistaDetalhado | null
  >(null);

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
    eventoId,
    setEventoId,
  ] = useState("");

  const [
    responsavel,
    setResponsavel,
  ] = useState("");

  const [
    historicoSaude,
    setHistoricoSaude,
  ] = useState("");

  const [
    statusInscricao,
    setStatusInscricao,
  ] = useState<
    | "Aprovado"
    | "Lista de espera"
  >("Lista de espera");

  /* ========================================
     PESSOA
  ======================================== */

  const pessoaSelecionada =
    pessoas.find(
      (pessoa) =>
        pessoa.id ===
        Number(
          pessoaId
        )
    );

  function calcularIdade(
    dataNascimento: string
  ):
    | number
    | null {
    if (!dataNascimento) {
      return null;
    }

    const nascimento =
      new Date(
        `${dataNascimento}T00:00:00`
      );

    if (
      Number.isNaN(
        nascimento.getTime()
      )
    ) {
      return null;
    }

    const hoje =
      new Date();

    let idade =
      hoje.getFullYear() -
      nascimento.getFullYear();

    const diferencaMes =
      hoje.getMonth() -
      nascimento.getMonth();

    if (
      diferencaMes < 0 ||
      (
        diferencaMes === 0 &&
        hoje.getDate() <
          nascimento.getDate()
      )
    ) {
      idade--;
    }

    return idade;
  }

  const idadePessoaSelecionada =
    pessoaSelecionada
      ? calcularIdade(
          pessoaSelecionada.dataNascimento
        )
      : null;

  function cadastroPessoaCompleto(
    idPessoa: number
  ) {
    const pessoa =
      pessoas.find(
        (item) =>
          item.id ===
          idPessoa
      );

    if (!pessoa) {
      return false;
    }

    const cpf =
      pessoa.cpf.replace(
        /\D/g,
        ""
      );

    return (
      cpf.length === 11 &&
      Boolean(
        pessoa.dataNascimento
      )
    );
  }

  /* ========================================
     EVENTO
  ======================================== */

  function obterNomeEvento(
    id: number
  ) {
    return (
      eventos.find(
        (evento) =>
          evento.id ===
          id
      )?.nome ??
      "Evento não encontrado"
    );
  }

  function contarAprovados(
    idEvento: number,
    ignorarCampistaId?: number
  ) {
    return campistas.filter(
      (campista) =>
        campista.id !==
          ignorarCampistaId &&
        campista.eventoId ===
          idEvento &&
        campista.statusInscricao ===
          "Aprovado"
    ).length;
  }

  /* ========================================
     FORMULÁRIO
  ======================================== */

  function limparFormulario() {
    setPessoaId("");

    setEventoId("");

    setResponsavel("");

    setHistoricoSaude("");

    setStatusInscricao(
      "Lista de espera"
    );

    setIdEmEdicao(
      null
    );
  }

  function abrirNovoCampista() {
    limparFormulario();

    if (
      pessoas.length === 0
    ) {
      window.alert(
        "Cadastre pelo menos uma pessoa antes de criar uma inscrição de campista."
      );

      return;
    }

    if (
      eventos.length ===
      0
    ) {
      window.alert(
        "Cadastre pelo menos um evento antes de criar uma inscrição."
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

  function editarCampista(
    campista: CampistaDetalhado
  ) {
    setIdEmEdicao(
      campista.id
    );

    setPessoaId(
      String(
        campista.pessoaId
      )
    );

    setEventoId(
      String(
        campista.eventoId
      )
    );

    setResponsavel(
      campista.responsavel
    );

    setHistoricoSaude(
      campista.historicoSaude
    );

    setStatusInscricao(
      campista.statusInscricao
    );

    setMostrarFormulario(
      true
    );
  }

  /* ========================================
     SALVAR
  ======================================== */

  function salvarCampista(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!pessoaId) {
      window.alert(
        "Selecione uma pessoa."
      );

      return;
    }

    if (!eventoId) {
      window.alert(
        "Selecione um evento."
      );

      return;
    }

    const idPessoa =
      Number(
        pessoaId
      );

    const pessoa =
      pessoas.find(
        (item) =>
          item.id ===
          idPessoa
      );

    if (!pessoa) {
      window.alert(
        "A pessoa selecionada não foi encontrada."
      );

      return;
    }

    const idade =
      calcularIdade(
        pessoa.dataNascimento
      );

    if (
      idade !== null &&
      idade < 18 &&
      !responsavel.trim()
    ) {
      window.alert(
        "Informe o responsável pelo campista menor de idade."
      );

      return;
    }

    const dadosCampista = {
      pessoaId:
        idPessoa,

      eventoId:
        Number(
          eventoId
        ),

      responsavel:
        idade !== null &&
        idade < 18
          ? responsavel.trim()
          : "",

      historicoSaude:
        historicoSaude.trim(),

      statusInscricao,
    };

    const resultado =
      idEmEdicao !== null
        ? atualizarCampista(
            idEmEdicao,
            dadosCampista
          )
        : adicionarCampista(
            dadosCampista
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

  function removerCampista(
    id: number
  ) {
    const confirmar =
      window.confirm(
        "Deseja excluir esta inscrição de campista? Use exclusão apenas para corrigir cadastros incorretos, pois a exclusão remove o histórico da inscrição."
      );

    if (!confirmar) {
      return;
    }

    excluirCampista(
      id
    );
  }

  /* ========================================
     INDICADORES
  ======================================== */

  const aprovados =
    campistas.filter(
      (campista) =>
        campista.statusInscricao ===
        "Aprovado"
    ).length;

  const listaEspera =
    campistas.filter(
      (campista) =>
        campista.statusInscricao ===
        "Lista de espera"
    ).length;

  const cadastrosIncompletos =
    campistas.filter(
      (campista) =>
        !campista.cadastroCompleto
    ).length;

  return (
    <div className="campistas-page">

      {/* CABEÇALHO */}

      <header className="campistas-header">

        <div>

          <h1>
            Campistas
          </h1>

          <p>
            Gerencie as inscrições
            de pessoas nos
            eventos.
          </p>

        </div>

        <button
          type="button"
          className="novo-campista-button"
          onClick={
            abrirNovoCampista
          }
          disabled={
            pessoas.length === 0 ||
            eventos.length ===
              0
          }
        >
          + Novo campista
        </button>

      </header>

      {/* RESUMO */}

      <section className="campistas-resumo">

        <div className="campistas-resumo-card">

          <span>
            Inscrições
          </span>

          <strong>
            {campistas.length}
          </strong>

        </div>

        <div className="campistas-resumo-card">

          <span>
            Aprovados
          </span>

          <strong className="campista-numero-aprovado">
            {aprovados}
          </strong>

        </div>

        <div className="campistas-resumo-card">

          <span>
            Lista de espera
          </span>

          <strong className="campista-numero-espera">
            {listaEspera}
          </strong>

        </div>

        <div className="campistas-resumo-card">

          <span>
            Cadastros incompletos
          </span>

          <strong
            className={
              cadastrosIncompletos > 0
                ? "campista-numero-alerta"
                : ""
            }
          >
            {
              cadastrosIncompletos
            }
          </strong>

        </div>

      </section>

      {/* FORMULÁRIO */}

      {mostrarFormulario && (
        <div className="campistas-overlay">

          <div className="campistas-modal">

            <header className="campistas-modal-header">

              <div>

                <h2>
                  {idEmEdicao !== null
                    ? "Editar inscrição"
                    : "Nova inscrição"}
                </h2>

                <p>
                  Vincule uma pessoa
                  cadastrada a um
                  evento.
                </p>

              </div>

              <button
                type="button"
                className="campistas-fechar"
                onClick={
                  fecharFormulario
                }
              >
                ×
              </button>

            </header>

            <form
              onSubmit={
                salvarCampista
              }
            >

              <div className="campistas-campo">

                <label htmlFor="pessoaCampista">
                  Pessoa
                </label>

                <select
                  id="pessoaCampista"
                  value={
                    pessoaId
                  }
                  disabled={
                    idEmEdicao !== null
                  }
                  onChange={(event) => {
                    setPessoaId(
                      event.target.value
                    );

                    setResponsavel(
                      ""
                    );
                  }}
                  required
                >

                  <option value="">
                    Selecione uma pessoa
                  </option>

                  {pessoas.map(
                    (pessoa) => {

                      const idade =
                        calcularIdade(
                          pessoa.dataNascimento
                        );

                      return (
                        <option
                          key={
                            pessoa.id
                          }
                          value={
                            pessoa.id
                          }
                        >
                          {pessoa.nome}
                          {idade !== null
                            ? ` — ${idade} anos`
                            : " — cadastro incompleto"}
                        </option>
                      );
                    }
                  )}

                </select>

              </div>

              {pessoaSelecionada && (
                <div className="campistas-pessoa-preview">

                  <div>

                    <span>
                      Pessoa selecionada
                    </span>

                    <strong>
                      {
                        pessoaSelecionada.nome
                      }
                    </strong>

                  </div>

                  <div>

                    <span>
                      Idade
                    </span>

                    <strong>
                      {idadePessoaSelecionada !==
                      null
                        ? `${idadePessoaSelecionada} anos`
                        : "Não informada"}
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
                      Cadastro
                    </span>

                    <strong
                      className={
                        cadastroPessoaCompleto(
                          pessoaSelecionada.id
                        )
                          ? "campista-cadastro-ok"
                          : "campista-cadastro-pendente"
                      }
                    >
                      {cadastroPessoaCompleto(
                        pessoaSelecionada.id
                      )
                        ? "Completo"
                        : "Incompleto"}
                    </strong>

                  </div>

                </div>
              )}

              {pessoaSelecionada &&
                !cadastroPessoaCompleto(
                  pessoaSelecionada.id
                ) && (
                <div className="campistas-alerta">

                  <strong>
                    Cadastro incompleto
                  </strong>

                  <p>
                    Informe CPF e data
                    de nascimento dessa
                    pessoa antes de
                    concluir a inscrição.
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        "/pessoas"
                      )
                    }
                  >
                    Abrir Pessoas
                  </button>

                </div>
              )}

              <div className="campistas-campo">

                <label htmlFor="eventoCampista">
                  Evento
                </label>

                <select
                  id="eventoCampista"
                  value={
                    eventoId
                  }
                  onChange={(event) =>
                    setEventoId(
                      event.target.value
                    )
                  }
                  required
                >

                  <option value="">
                    Selecione um
                    evento
                  </option>

                  {eventos.map(
                    (evento) => {

                      const total =
                        contarAprovados(
                          evento.id,
                          idEmEdicao ??
                            undefined
                        );

                      return (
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
                          {" — "}
                          {total}/
                          {
                            evento.limiteParticipantes
                          }{" "}
                          aprovados
                        </option>
                      );
                    }
                  )}

                </select>

              </div>

              {idadePessoaSelecionada !==
                null &&
                idadePessoaSelecionada <
                  18 && (
                <div className="campistas-campo">

                  <label htmlFor="responsavelCampista">
                    Responsável
                  </label>

                  <input
                    id="responsavelCampista"
                    type="text"
                    value={
                      responsavel
                    }
                    onChange={(event) =>
                      setResponsavel(
                        event.target.value
                      )
                    }
                    placeholder="Nome do responsável"
                    required
                  />

                </div>
              )}

              <div className="campistas-campo">

                <label htmlFor="saudeCampista">
                  Histórico de saúde
                </label>

                <textarea
                  id="saudeCampista"
                  value={
                    historicoSaude
                  }
                  onChange={(event) =>
                    setHistoricoSaude(
                      event.target.value
                    )
                  }
                  placeholder="Alergias, medicamentos, restrições ou outras observações"
                  rows={4}
                />

              </div>

              <div className="campistas-campo">

                <label htmlFor="statusCampista">
                  Status da inscrição
                </label>

                <select
                  id="statusCampista"
                  value={
                    statusInscricao
                  }
                  onChange={(event) =>
                    setStatusInscricao(
                      event.target.value as
                        | "Aprovado"
                        | "Lista de espera"
                    )
                  }
                >

                  <option value="Lista de espera">
                    Lista de espera
                  </option>

                  <option value="Aprovado">
                    Aprovado
                  </option>

                </select>

              </div>

              <div className="campistas-modal-botoes">

                <button
                  type="button"
                  className="campistas-cancelar"
                  onClick={
                    fecharFormulario
                  }
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="campistas-salvar"
                >
                  {idEmEdicao !== null
                    ? "Salvar alterações"
                    : "Salvar inscrição"}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {/* VISUALIZAÇÃO */}

      {campistaVisualizado && (
        <div
          className="campistas-overlay"
          onClick={() =>
            setCampistaVisualizado(
              null
            )
          }
        >

          <div
            className="campistas-visualizacao"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <header className="campistas-modal-header">

              <div>

                <span className="campistas-subtitulo">
                  Detalhes da inscrição
                </span>

                <h2>
                  {
                    campistaVisualizado.nome
                  }
                </h2>

              </div>

              <button
                type="button"
                className="campistas-fechar"
                onClick={() =>
                  setCampistaVisualizado(
                    null
                  )
                }
              >
                ×
              </button>

            </header>

            <div className="campistas-status-area">

              <span
                className={
                  campistaVisualizado.statusInscricao ===
                  "Aprovado"
                    ? "campista-status campista-status-aprovado"
                    : "campista-status campista-status-espera"
                }
              >
                {
                  campistaVisualizado.statusInscricao
                }
              </span>

            </div>

            <div className="campistas-detalhes">

              <div>

                <span>
                  Idade
                </span>

                <strong>
                  {campistaVisualizado.idade !==
                  null
                    ? `${campistaVisualizado.idade} anos`
                    : "Não informada"}
                </strong>

              </div>

              <div>

                <span>
                  Telefone
                </span>

                <strong>
                  {campistaVisualizado.telefone ||
                    "Não informado"}
                </strong>

              </div>

              <div>

                <span>
                  Evento
                </span>

                <strong>
                  {obterNomeEvento(
                    campistaVisualizado.eventoId
                  )}
                </strong>

              </div>

              <div>

                <span>
                  Responsável
                </span>

                <strong>
                  {campistaVisualizado.responsavel ||
                    "Não se aplica"}
                </strong>

              </div>

              <div className="campistas-detalhe-largo">

                <span>
                  Histórico de saúde
                </span>

                <strong>
                  {campistaVisualizado.historicoSaude ||
                    "Sem observações"}
                </strong>

              </div>

            </div>

            <footer className="campistas-visualizacao-footer">

              <button
                type="button"
                className="campistas-cancelar"
                onClick={() =>
                  setCampistaVisualizado(
                    null
                  )
                }
              >
                Fechar
              </button>

              <button
                type="button"
                className="campistas-salvar"
                onClick={() => {
                  const campista =
                    campistaVisualizado;

                  setCampistaVisualizado(
                    null
                  );

                  editarCampista(
                    campista
                  );
                }}
              >
                Editar inscrição
              </button>

            </footer>

          </div>

        </div>
      )}

      {/* TABELA */}

      <section className="campistas-card">

        <div className="campistas-card-header">

          <h2>
            Inscrições cadastradas
          </h2>

          <span>
            {campistas.length}{" "}
            registro(s)
          </span>

        </div>

        {campistas.length ===
        0 ? (

          <div className="campistas-empty">

            <h3>
              Nenhuma inscrição
            </h3>

            <p>
              Cadastre uma pessoa e
              vincule-a a um
              evento.
            </p>

          </div>

        ) : (

          <div className="campistas-table-container">

            <table className="campistas-table">

              <thead>

                <tr>
                  <th>Nome</th>
                  <th>Idade</th>
                  <th>Telefone</th>
                  <th>Evento</th>
                  <th>Cadastro</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>

              </thead>

              <tbody>

                {campistas.map(
                  (campista) => (

                    <tr
                      key={
                        campista.id
                      }
                    >

                      <td>
                        <strong>
                          {
                            campista.nome
                          }
                        </strong>
                      </td>

                      <td>
                        {campista.idade !==
                        null
                          ? `${campista.idade} anos`
                          : "-"}
                      </td>

                      <td>
                        {campista.telefone ||
                          "-"}
                      </td>

                      <td>
                        {obterNomeEvento(
                          campista.eventoId
                        )}
                      </td>

                      <td>

                        <span
                          className={
                            campista.cadastroCompleto
                              ? "campista-cadastro campista-cadastro-completo"
                              : "campista-cadastro campista-cadastro-incompleto"
                          }
                        >
                          {campista.cadastroCompleto
                            ? "Completo"
                            : "Incompleto"}
                        </span>

                      </td>

                      <td>

                        <span
                          className={
                            campista.statusInscricao ===
                            "Aprovado"
                              ? "campista-status campista-status-aprovado"
                              : "campista-status campista-status-espera"
                          }
                        >
                          {
                            campista.statusInscricao
                          }
                        </span>

                      </td>

                      <td>

                        <div className="campistas-acoes">

                          <button
                            type="button"
                            className="campistas-ver"
                            onClick={() =>
                              setCampistaVisualizado(
                                campista
                              )
                            }
                          >
                            Ver
                          </button>

                          <button
                            type="button"
                            className="campistas-editar"
                            onClick={() =>
                              editarCampista(
                                campista
                              )
                            }
                          >
                            Editar
                          </button>

                          <button
                            type="button"
                            className="campistas-excluir"
                            onClick={() =>
                              removerCampista(
                                campista.id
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

export default Campistas;