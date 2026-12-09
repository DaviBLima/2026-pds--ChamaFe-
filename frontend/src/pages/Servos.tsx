import { useState } from "react";
import type { FormEvent } from "react";

import {
  useNavigate,
} from "react-router";

import {
  useChamaFe,
  type ServoDetalhado,
} from "../contexts/ChamaFeContext";

import "./Servos.css";

function Servos() {
  const navigate =
    useNavigate();

  const {
    pessoas,
    servos,
    registrosReciclagem,
    escalas,

    adicionarServo,

    excluirServo:
      excluirServoContext,
  } = useChamaFe();

  const [
    mostrarFormulario,
    setMostrarFormulario,
  ] = useState(false);

  const [
    servoVisualizado,
    setServoVisualizado,
  ] = useState<
    ServoDetalhado | null
  >(null);

  const [
    pessoaId,
    setPessoaId,
  ] = useState("");

  /* ========================================
     PESSOAS DISPONÍVEIS
  ======================================== */

  const pessoasDisponiveis =
    pessoas.filter(
      (pessoa) =>
        !servos.some(
          (servo) =>
            servo.pessoaId ===
            pessoa.id
        )
    );

  /* ========================================
     AUXILIARES
  ======================================== */

  function obterPessoa(
    id: number
  ) {
    return pessoas.find(
      (pessoa) =>
        pessoa.id === id
    );
  }

  function formatarCPF(
    cpf: string
  ) {
    const numeros =
      cpf.replace(
        /\D/g,
        ""
      );

    if (
      numeros.length !==
      11
    ) {
      return "Não informado";
    }

    return `${numeros.slice(
      0,
      3
    )}.${numeros.slice(
      3,
      6
    )}.${numeros.slice(
      6,
      9
    )}-${numeros.slice(
      9
    )}`;
  }

  function possuiCadastroCompleto(
    pessoaIdAtual: number
  ) {
    const pessoa =
      obterPessoa(
        pessoaIdAtual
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
      pessoa.nome.trim() !==
        "" &&
      cpf.length === 11 &&
      pessoa.dataNascimento !==
        ""
    );
  }

  function contarReciclagens(
    servoId: number
  ) {
    return registrosReciclagem.filter(
      (registro) =>
        registro.servoId ===
        servoId
    ).length;
  }

  function contarEscalas(
    servoId: number
  ) {
    return escalas.filter(
      (escala) =>
        escala.servoId ===
        servoId
    ).length;
  }

  /* ========================================
     FORMULÁRIO
  ======================================== */

  function limparFormulario() {
    setPessoaId("");
  }

  function abrirNovoServo() {
    limparFormulario();

    if (
      pessoasDisponiveis.length ===
      0
    ) {
      window.alert(
        "Não existem pessoas disponíveis para vincular como servo. Cadastre uma nova pessoa ou verifique se todas já possuem vínculo."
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
     SALVAR
  ======================================== */

  function salvarServo(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!pessoaId) {
      window.alert(
        "Selecione uma pessoa."
      );

      return;
    }

    const idPessoa =
      Number(
        pessoaId
      );

    const pessoa =
      obterPessoa(
        idPessoa
      );

    if (!pessoa) {
      window.alert(
        "A pessoa selecionada não foi encontrada."
      );

      return;
    }

    const resultado =
      adicionarServo(
        idPessoa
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
     REMOVER VÍNCULO
  ======================================== */

  function removerServo(
    id: number
  ) {
    const confirmar =
      window.confirm(
        "Deseja remover o vínculo desta pessoa como servo? A pessoa continuará existindo no Cadastro de Pessoas."
      );

    if (!confirmar) {
      return;
    }

    const resultado =
      excluirServoContext(
        id
      );

    window.alert(
      resultado.mensagem
    );
  }

  return (
    <div className="servos-page">

      {/* =====================================
          CABEÇALHO
      ====================================== */}

      <header className="servos-header">

        <div>

          <h1>
            Servos
          </h1>

          <p>
            Gerencie os vínculos de
            pessoas que atuam como
            servos.
          </p>

        </div>

        <button
          type="button"
          className="novo-servo-button"
          onClick={
            abrirNovoServo
          }
          disabled={
            pessoasDisponiveis.length ===
            0
          }
        >
          + Novo servo
        </button>

      </header>

      {/* =====================================
          FORMULÁRIO
      ====================================== */}

      {mostrarFormulario && (
        <div className="servo-overlay">

          <div className="servo-formulario">

            <header className="servo-formulario-header">

              <div>

                <h2>
                  Novo servo
                </h2>

                <p>
                  Selecione uma pessoa
                  já cadastrada no
                  sistema.
                </p>

              </div>

              <button
                type="button"
                className="servo-fechar"
                onClick={
                  fecharFormulario
                }
              >
                ×
              </button>

            </header>

            <form
              onSubmit={
                salvarServo
              }
            >

              <div className="servo-campo">

                <label htmlFor="pessoaServo">
                  Pessoa
                </label>

                <select
                  id="pessoaServo"
                  value={
                    pessoaId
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

                  {pessoasDisponiveis.map(
                    (pessoa) => (

                      <option
                        key={
                          pessoa.id
                        }
                        value={
                          pessoa.id
                        }
                      >
                        {pessoa.nome}
                        {pessoa.cpf
                          ? ` — ${formatarCPF(
                              pessoa.cpf
                            )}`
                          : " — cadastro incompleto"}
                      </option>

                    )
                  )}

                </select>

              </div>

              {pessoaId && (
                <div className="servo-campo">

                  <label>
                    Dados da pessoa
                  </label>

                  <div>

                    <strong>
                      {obterPessoa(
                        Number(
                          pessoaId
                        )
                      )?.nome}
                    </strong>

                    <p>
                      Telefone:{" "}
                      {obterPessoa(
                        Number(
                          pessoaId
                        )
                      )?.telefone ||
                        "Não informado"}
                    </p>

                    <p>
                      E-mail:{" "}
                      {obterPessoa(
                        Number(
                          pessoaId
                        )
                      )?.email ||
                        "Não informado"}
                    </p>

                  </div>

                </div>
              )}

              <div className="servo-formulario-botoes">

                <button
                  type="button"
                  className="servo-cancelar"
                  onClick={
                    fecharFormulario
                  }
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="servo-salvar"
                >
                  Criar vínculo
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {/* =====================================
          VISUALIZAÇÃO
      ====================================== */}

      {servoVisualizado && (
        <div
          className="servo-overlay"
          onClick={() =>
            setServoVisualizado(
              null
            )
          }
        >

          <div
            className="servo-visualizacao"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <header className="servo-visualizacao-header">

              <div>

                <span>
                  Detalhes do servo
                </span>

                <h2>
                  {
                    servoVisualizado.nome
                  }
                </h2>

              </div>

              <button
                type="button"
                className="servo-fechar"
                onClick={() =>
                  setServoVisualizado(
                    null
                  )
                }
              >
                ×
              </button>

            </header>

            <div className="servo-detalhes">

              <div>

                <span>
                  Telefone
                </span>

                <strong>
                  {servoVisualizado.telefone ||
                    "Não informado"}
                </strong>

              </div>

              <div>

                <span>
                  E-mail
                </span>

                <strong>
                  {servoVisualizado.email ||
                    "Não informado"}
                </strong>

              </div>

              <div>

                <span>
                  CPF
                </span>

                <strong>
                  {formatarCPF(
                    obterPessoa(
                      servoVisualizado.pessoaId
                    )?.cpf ??
                      ""
                  )}
                </strong>

              </div>

              <div>

                <span>
                  Cadastro
                </span>

                <strong>
                  {possuiCadastroCompleto(
                    servoVisualizado.pessoaId
                  )
                    ? "Completo"
                    : "Incompleto"}
                </strong>

              </div>

              <div>

                <span>
                  Reciclagens
                </span>

                <strong>
                  {contarReciclagens(
                    servoVisualizado.id
                  )}
                </strong>

              </div>

              <div>

                <span>
                  Escalas
                </span>

                <strong>
                  {contarEscalas(
                    servoVisualizado.id
                  )}
                </strong>

              </div>

            </div>

            <footer className="servo-visualizacao-footer">

              <button
                type="button"
                className="servo-voltar"
                onClick={() =>
                  setServoVisualizado(
                    null
                  )
                }
              >
                Fechar
              </button>

              <button
                type="button"
                className="servo-editar-modal"
                onClick={() => {
                  setServoVisualizado(
                    null
                  );

                  navigate(
                    "/pessoas"
                  );
                }}
              >
                Abrir Pessoas
              </button>

            </footer>

          </div>

        </div>
      )}

      {/* =====================================
          LISTAGEM
      ====================================== */}

      <section className="servos-card">

        <div className="servos-card-header">

          <h2>
            Servos cadastrados
          </h2>

          <span>
            {servos.length}{" "}
            registro(s)
          </span>

        </div>

        {servos.length ===
        0 ? (

          <div className="servos-empty">

            <h3>
              Nenhum servo cadastrado
            </h3>

            <p>
              Cadastre uma pessoa e
              depois crie o vínculo
              dela como servo.
            </p>

          </div>

        ) : (

          <div className="servos-table-container">

            <table className="servos-table">

              <thead>

                <tr>
                  <th>Nome</th>
                  <th>Telefone</th>
                  <th>E-mail</th>
                  <th>Cadastro</th>
                  <th>Reciclagens</th>
                  <th>Escalas</th>
                  <th>Ações</th>
                </tr>

              </thead>

              <tbody>

                {servos.map(
                  (servo) => (

                    <tr
                      key={
                        servo.id
                      }
                    >

                      <td>

                        <strong>
                          {
                            servo.nome
                          }
                        </strong>

                      </td>

                      <td>
                        {servo.telefone ||
                          "-"}
                      </td>

                      <td>
                        {servo.email ||
                          "-"}
                      </td>

                      <td>

                        {possuiCadastroCompleto(
                          servo.pessoaId
                        )
                          ? "Completo"
                          : "Incompleto"}

                      </td>

                      <td>
                        {contarReciclagens(
                          servo.id
                        )}
                      </td>

                      <td>
                        {contarEscalas(
                          servo.id
                        )}
                      </td>

                      <td>

                        <div className="servo-acoes">

                          <button
                            type="button"
                            className="servo-ver"
                            onClick={() =>
                              setServoVisualizado(
                                servo
                              )
                            }
                          >
                            Ver
                          </button>

                          <button
                            type="button"
                            className="servo-editar"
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
                            className="servo-excluir"
                            onClick={() =>
                              removerServo(
                                servo.id
                              )
                            }
                          >
                            Remover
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

export default Servos;