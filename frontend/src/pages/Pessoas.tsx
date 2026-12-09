import { useState } from "react";
import type { FormEvent } from "react";

import {
  useChamaFe,
  type Pessoa,
} from "../contexts/ChamaFeContext";

import "./Pessoas.css";

function Pessoas() {
  const {
    pessoas,
    adicionarPessoa,
    atualizarPessoa,
    excluirPessoa,
  } = useChamaFe();

  const [
    mostrarFormulario,
    setMostrarFormulario,
  ] = useState(false);

  const [
    pessoaVisualizada,
    setPessoaVisualizada,
  ] = useState<Pessoa | null>(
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
    cpf,
    setCpf,
  ] = useState("");

  const [
    dataNascimento,
    setDataNascimento,
  ] = useState("");

  const [
    telefone,
    setTelefone,
  ] = useState("");

  const [
    email,
    setEmail,
  ] = useState("");

  /* ========================================
     CPF
  ======================================== */

  function formatarCPF(
    valor: string
  ) {
    const numeros =
      valor
        .replace(
          /\D/g,
          ""
        )
        .slice(
          0,
          11
        );

    return numeros
      .replace(
        /(\d{3})(\d)/,
        "$1.$2"
      )
      .replace(
        /(\d{3})(\d)/,
        "$1.$2"
      )
      .replace(
        /(\d{3})(\d{1,2})$/,
        "$1-$2"
      );
  }

  function mascararCPF(
    valor: string
  ) {
    const cpfFormatado =
      formatarCPF(
        valor
      );

    if (
      cpfFormatado.length <
      14
    ) {
      return cpfFormatado;
    }

    return `***.${cpfFormatado.slice(
      4,
      7
    )}.${cpfFormatado.slice(
      8
    )}`;
  }

  /* ========================================
     DATA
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

  function calcularIdade(
    data: string
  ) {
    if (!data) {
      return "-";
    }

    const hoje =
      new Date();

    const nascimento =
      new Date(
        `${data}T00:00:00`
      );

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

  /* ========================================
     FORM
  ======================================== */

  function limparFormulario() {
    setNome("");
    setCpf("");
    setDataNascimento("");
    setTelefone("");
    setEmail("");
    setIdEmEdicao(null);
  }

  function abrirNovaPessoa() {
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

  function editarPessoa(
    pessoa: Pessoa
  ) {
    setIdEmEdicao(
      pessoa.id
    );

    setNome(
      pessoa.nome
    );

    setCpf(
      formatarCPF(
        pessoa.cpf
      )
    );

    setDataNascimento(
      pessoa.dataNascimento
    );

    setTelefone(
      pessoa.telefone
    );

    setEmail(
      pessoa.email
    );

    setMostrarFormulario(
      true
    );
  }

  /* ========================================
     SALVAR
  ======================================== */

  function salvarPessoa(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const nomeLimpo =
      nome.trim();

    const telefoneLimpo =
      telefone.trim();

    const emailLimpo =
      email
        .trim()
        .toLowerCase();

    const cpfNumeros =
      cpf.replace(
        /\D/g,
        ""
      );

    if (!nomeLimpo) {
      window.alert(
        "Informe o nome da pessoa."
      );

      return;
    }

    if (
      cpfNumeros.length !==
      11
    ) {
      window.alert(
        "Informe um CPF com 11 dígitos."
      );

      return;
    }

    if (!dataNascimento) {
      window.alert(
        "Informe a data de nascimento."
      );

      return;
    }

    const hoje =
      new Date();

    const nascimento =
      new Date(
        `${dataNascimento}T00:00:00`
      );

    if (
      nascimento >
      hoje
    ) {
      window.alert(
        "A data de nascimento não pode estar no futuro."
      );

      return;
    }

    const dadosPessoa = {
      nome:
        nomeLimpo,

      cpf:
        cpfNumeros,

      dataNascimento,

      telefone:
        telefoneLimpo,

      email:
        emailLimpo,
    };

    const resultado =
      idEmEdicao !== null
        ? atualizarPessoa(
            idEmEdicao,
            dadosPessoa
          )
        : adicionarPessoa(
            dadosPessoa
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

  function removerPessoa(
    id: number
  ) {
    const confirmar =
      window.confirm(
        "Tem certeza que deseja excluir esta pessoa?"
      );

    if (!confirmar) {
      return;
    }

    const resultado =
      excluirPessoa(id);

    window.alert(
      resultado.mensagem
    );
  }

  return (
    <div className="pessoas-page">

      <header className="pessoas-header">

        <div>

          <span className="pessoas-subtitulo">
            Cadastro único
          </span>

          <h1>
            Pessoas
          </h1>

          <p>
            Cadastro central das
            pessoas do ChamaFé.
          </p>

        </div>

        <button
          type="button"
          className="nova-pessoa-button"
          onClick={
            abrirNovaPessoa
          }
        >
          + Nova pessoa
        </button>

      </header>

      <div className="pessoas-aviso">

        <strong>
          Cadastro central
        </strong>

        <p>
          Nesta primeira etapa,
          Campistas, Servos e Membros
          ainda utilizam seus cadastros
          antigos. Eles serão migrados
          gradualmente para este
          cadastro único.
        </p>

      </div>

      <section className="pessoas-resumo">

        <div className="pessoas-resumo-card">

          <span>
            Pessoas cadastradas
          </span>

          <strong>
            {pessoas.length}
          </strong>

        </div>

        <div className="pessoas-resumo-card">

          <span>
            Com telefone
          </span>

          <strong>
            {
              pessoas.filter(
                (pessoa) =>
                  Boolean(
                    pessoa.telefone
                      .trim()
                  )
              ).length
            }
          </strong>

        </div>

        <div className="pessoas-resumo-card">

          <span>
            Com e-mail
          </span>

          <strong>
            {
              pessoas.filter(
                (pessoa) =>
                  Boolean(
                    pessoa.email
                      .trim()
                  )
              ).length
            }
          </strong>

        </div>

      </section>

      {/* FORMULÁRIO */}

      {mostrarFormulario && (
        <div className="pessoas-overlay">

          <div className="pessoas-modal">

            <header className="pessoas-modal-header">

              <div>

                <h2>
                  {idEmEdicao !== null
                    ? "Editar pessoa"
                    : "Nova pessoa"}
                </h2>

                <p>
                  Preencha os dados
                  básicos da pessoa.
                </p>

              </div>

              <button
                type="button"
                className="pessoas-fechar"
                onClick={
                  fecharFormulario
                }
              >
                ×
              </button>

            </header>

            <form
              onSubmit={
                salvarPessoa
              }
            >

              <div className="pessoas-campo">

                <label htmlFor="nomePessoa">
                  Nome completo
                </label>

                <input
                  id="nomePessoa"
                  type="text"
                  value={nome}
                  onChange={(event) =>
                    setNome(
                      event.target.value
                    )
                  }
                  placeholder="Nome completo"
                  required
                />

              </div>

              <div className="pessoas-duas-colunas">

                <div className="pessoas-campo">

                  <label htmlFor="cpfPessoa">
                    CPF
                  </label>

                  <input
                    id="cpfPessoa"
                    type="text"
                    inputMode="numeric"
                    value={cpf}
                    onChange={(event) =>
                      setCpf(
                        formatarCPF(
                          event.target.value
                        )
                      )
                    }
                    placeholder="000.000.000-00"
                    maxLength={14}
                    required
                  />

                </div>

                <div className="pessoas-campo">

                  <label htmlFor="nascimentoPessoa">
                    Data de nascimento
                  </label>

                  <input
                    id="nascimentoPessoa"
                    type="date"
                    value={
                      dataNascimento
                    }
                    onChange={(event) =>
                      setDataNascimento(
                        event.target.value
                      )
                    }
                    required
                  />

                </div>

              </div>

              <div className="pessoas-duas-colunas">

                <div className="pessoas-campo">

                  <label htmlFor="telefonePessoa">
                    Telefone
                  </label>

                  <input
                    id="telefonePessoa"
                    type="tel"
                    value={
                      telefone
                    }
                    onChange={(event) =>
                      setTelefone(
                        event.target.value
                      )
                    }
                    placeholder="(42) 99999-9999"
                  />

                </div>

                <div className="pessoas-campo">

                  <label htmlFor="emailPessoa">
                    E-mail
                  </label>

                  <input
                    id="emailPessoa"
                    type="email"
                    value={email}
                    onChange={(event) =>
                      setEmail(
                        event.target.value
                      )
                    }
                    placeholder="email@exemplo.com"
                  />

                </div>

              </div>

              <div className="pessoas-modal-botoes">

                <button
                  type="button"
                  className="pessoas-cancelar"
                  onClick={
                    fecharFormulario
                  }
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="pessoas-salvar"
                >
                  {idEmEdicao !== null
                    ? "Salvar alterações"
                    : "Salvar pessoa"}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {/* VISUALIZAÇÃO */}

      {pessoaVisualizada && (
        <div
          className="pessoas-overlay"
          onClick={() =>
            setPessoaVisualizada(
              null
            )
          }
        >

          <div
            className="pessoas-visualizacao"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <header className="pessoas-modal-header">

              <div>

                <span className="pessoas-subtitulo">
                  Dados pessoais
                </span>

                <h2>
                  {
                    pessoaVisualizada.nome
                  }
                </h2>

              </div>

              <button
                type="button"
                className="pessoas-fechar"
                onClick={() =>
                  setPessoaVisualizada(
                    null
                  )
                }
              >
                ×
              </button>

            </header>

            <div className="pessoas-detalhes">

              <div>

                <span>
                  CPF
                </span>

                <strong>
                  {mascararCPF(
                    pessoaVisualizada.cpf
                  )}
                </strong>

              </div>

              <div>

                <span>
                  Nascimento
                </span>

                <strong>
                  {formatarData(
                    pessoaVisualizada
                      .dataNascimento
                  )}
                </strong>

              </div>

              <div>

                <span>
                  Idade
                </span>

                <strong>
                  {calcularIdade(
                    pessoaVisualizada
                      .dataNascimento
                  )}{" "}
                  anos
                </strong>

              </div>

              <div>

                <span>
                  Telefone
                </span>

                <strong>
                  {pessoaVisualizada.telefone ||
                    "-"}
                </strong>

              </div>

              <div>

                <span>
                  E-mail
                </span>

                <strong>
                  {pessoaVisualizada.email ||
                    "-"}
                </strong>

              </div>

            </div>

            <footer className="pessoas-visualizacao-footer">

              <button
                type="button"
                className="pessoas-cancelar"
                onClick={() =>
                  setPessoaVisualizada(
                    null
                  )
                }
              >
                Fechar
              </button>

              <button
                type="button"
                className="pessoas-salvar"
                onClick={() => {
                  const pessoa =
                    pessoaVisualizada;

                  setPessoaVisualizada(
                    null
                  );

                  editarPessoa(
                    pessoa
                  );
                }}
              >
                Editar pessoa
              </button>

            </footer>

          </div>

        </div>
      )}

      {/* TABELA */}

      <section className="pessoas-card">

        <div className="pessoas-card-header">

          <h2>
            Pessoas cadastradas
          </h2>

          <span>
            {pessoas.length}{" "}
            registro(s)
          </span>

        </div>

        {pessoas.length === 0 ? (

          <div className="pessoas-empty">

            <h3>
              Nenhuma pessoa cadastrada
            </h3>

            <p>
              O cadastro central de
              pessoas aparecerá aqui.
            </p>

          </div>

        ) : (

          <div className="pessoas-table-container">

            <table className="pessoas-table">

              <thead>

                <tr>
                  <th>Nome</th>
                  <th>CPF</th>
                  <th>Idade</th>
                  <th>Telefone</th>
                  <th>E-mail</th>
                  <th>Ações</th>
                </tr>

              </thead>

              <tbody>

                {pessoas.map(
                  (pessoa) => (

                    <tr
                      key={
                        pessoa.id
                      }
                    >

                      <td>
                        <strong>
                          {
                            pessoa.nome
                          }
                        </strong>
                      </td>

                      <td>
                        {mascararCPF(
                          pessoa.cpf
                        )}
                      </td>

                      <td>
                        {calcularIdade(
                          pessoa.dataNascimento
                        )}
                      </td>

                      <td>
                        {pessoa.telefone ||
                          "-"}
                      </td>

                      <td>
                        {pessoa.email ||
                          "-"}
                      </td>

                      <td>

                        <div className="pessoas-acoes">

                          <button
                            type="button"
                            className="pessoas-ver"
                            onClick={() =>
                              setPessoaVisualizada(
                                pessoa
                              )
                            }
                          >
                            Ver
                          </button>

                          <button
                            type="button"
                            className="pessoas-editar"
                            onClick={() =>
                              editarPessoa(
                                pessoa
                              )
                            }
                          >
                            Editar
                          </button>

                          <button
                            type="button"
                            className="pessoas-excluir"
                            onClick={() =>
                              removerPessoa(
                                pessoa.id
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

export default Pessoas;