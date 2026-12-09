import { useState } from "react";
import type { FormEvent } from "react";

import {
  useChamaFe,
  type Material,
} from "../contexts/ChamaFeContext";

import "./Materiais.css";

/* ========================================
   DATA LOCAL
======================================== */

function obterDataHoje() {
  const agora = new Date();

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

function Materiais() {
  const {
    materiais,
    movimentacoesMaterial,

    adicionarMaterial,
    atualizarMaterial,

    excluirMaterial:
      excluirMaterialContext,

    registrarMovimentacaoMaterial,
  } = useChamaFe();

  /* ========================================
     MODAL MATERIAL
  ======================================== */

  const [
    mostrarFormularioMaterial,
    setMostrarFormularioMaterial,
  ] = useState(false);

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
    categoria,
    setCategoria,
  ] = useState("");

  const [
    unidade,
    setUnidade,
  ] = useState("un");

  const [
    estoqueMinimo,
    setEstoqueMinimo,
  ] = useState("0");

  /* ========================================
     MODAL MOVIMENTAÇÃO
  ======================================== */

  const [
    mostrarMovimentacao,
    setMostrarMovimentacao,
  ] = useState(false);

  const [
    materialMovimentacaoId,
    setMaterialMovimentacaoId,
  ] = useState("");

  const [
    tipoMovimentacao,
    setTipoMovimentacao,
  ] = useState<
    "Entrada" | "Saída"
  >("Entrada");

  const [
    quantidade,
    setQuantidade,
  ] = useState("");

  const [
    data,
    setData,
  ] = useState(
    obterDataHoje()
  );

  const [
    observacao,
    setObservacao,
  ] = useState("");

  /* ========================================
     ESTOQUE
  ======================================== */

  function calcularEstoque(
    materialId: number
  ) {
    return movimentacoesMaterial
      .filter(
        (movimentacao) =>
          movimentacao.materialId ===
          materialId
      )
      .reduce(
        (
          total,
          movimentacao
        ) => {
          if (
            movimentacao.tipo ===
            "Entrada"
          ) {
            return (
              total +
              movimentacao.quantidade
            );
          }

          return (
            total -
            movimentacao.quantidade
          );
        },
        0
      );
  }

  /* ========================================
     MATERIAL
  ======================================== */

  function limparMaterial() {
    setNome("");
    setCategoria("");
    setUnidade("un");
    setEstoqueMinimo("0");
    setIdEmEdicao(null);
  }

  function abrirNovoMaterial() {
    limparMaterial();

    setMostrarFormularioMaterial(
      true
    );
  }

  function fecharMaterial() {
    limparMaterial();

    setMostrarFormularioMaterial(
      false
    );
  }

  function editarMaterial(
    material: Material
  ) {
    setIdEmEdicao(
      material.id
    );

    setNome(
      material.nome
    );

    setCategoria(
      material.categoria
    );

    /*
      Compatibilidade com materiais
      antigos cadastrados com unidade
      incorreta.
    */

    const unidadesValidas = [
      "un",
      "kg",
      "g",
      "L",
      "mL",
      "caixa",
      "pacote",
      "rolo",
    ];

    setUnidade(
      unidadesValidas.includes(
        material.unidade
      )
        ? material.unidade
        : "un"
    );

    setEstoqueMinimo(
      String(
        material.estoqueMinimo
      )
    );

    setMostrarFormularioMaterial(
      true
    );
  }

  function salvarMaterial(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const nomeLimpo =
      nome.trim();

    const categoriaLimpa =
      categoria.trim();

    const minimo =
      Number(
        estoqueMinimo
      );

    if (!nomeLimpo) {
      window.alert(
        "Informe o nome do material."
      );

      return;
    }

    if (!categoriaLimpa) {
      window.alert(
        "Informe a categoria."
      );

      return;
    }

    if (!unidade) {
      window.alert(
        "Selecione a unidade de medida."
      );

      return;
    }

    if (
      !Number.isFinite(minimo) ||
      minimo < 0
    ) {
      window.alert(
        "O estoque mínimo não pode ser negativo."
      );

      return;
    }

    const nomeDuplicado =
      materiais.some(
        (material) =>
          material.nome
            .trim()
            .toLowerCase() ===
            nomeLimpo.toLowerCase() &&
          material.id !==
            idEmEdicao
      );

    if (nomeDuplicado) {
      window.alert(
        "Já existe um material cadastrado com este nome."
      );

      return;
    }

    const dadosMaterial = {
      nome:
        nomeLimpo,

      categoria:
        categoriaLimpa,

      unidade,

      estoqueMinimo:
        minimo,
    };

    if (
      idEmEdicao !== null
    ) {
      atualizarMaterial(
        idEmEdicao,
        dadosMaterial
      );
    } else {
      adicionarMaterial(
        dadosMaterial
      );
    }

    fecharMaterial();
  }

  function removerMaterial(
    id: number
  ) {
    const confirmar =
      window.confirm(
        "Tem certeza que deseja excluir este material?"
      );

    if (!confirmar) {
      return;
    }

    const resultado =
      excluirMaterialContext(
        id
      );

    window.alert(
      resultado.mensagem
    );
  }

  /* ========================================
     MOVIMENTAÇÃO
  ======================================== */

  function limparMovimentacao() {
    setMaterialMovimentacaoId("");

    setTipoMovimentacao(
      "Entrada"
    );

    setQuantidade("");

    setData(
      obterDataHoje()
    );

    setObservacao("");
  }

  function abrirMovimentacao(
    materialId?: number,
    tipo:
      | "Entrada"
      | "Saída" = "Entrada"
  ) {
    limparMovimentacao();

    if (
      materialId !== undefined
    ) {
      setMaterialMovimentacaoId(
        String(materialId)
      );
    }

    setTipoMovimentacao(
      tipo
    );

    setMostrarMovimentacao(
      true
    );
  }

  function fecharMovimentacao() {
    limparMovimentacao();

    setMostrarMovimentacao(
      false
    );
  }

  function salvarMovimentacao(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !materialMovimentacaoId
    ) {
      window.alert(
        "Selecione um material."
      );

      return;
    }

    const quantidadeNumero =
      Number(
        quantidade
      );

    if (
      !Number.isFinite(
        quantidadeNumero
      ) ||
      quantidadeNumero <= 0
    ) {
      window.alert(
        "Informe uma quantidade maior que zero."
      );

      return;
    }

    if (!data) {
      window.alert(
        "Informe a data da movimentação."
      );

      return;
    }

    if (
      data >
      obterDataHoje()
    ) {
      window.alert(
        "A data da movimentação não pode estar no futuro."
      );

      return;
    }

    const resultado =
      registrarMovimentacaoMaterial(
        {
          materialId:
            Number(
              materialMovimentacaoId
            ),

          tipo:
            tipoMovimentacao,

          quantidade:
            quantidadeNumero,

          data,

          observacao:
            observacao.trim(),
        }
      );

    if (
      !resultado.sucesso
    ) {
      window.alert(
        resultado.mensagem
      );

      return;
    }

    fecharMovimentacao();
  }

  /* ========================================
     AUXILIARES
  ======================================== */

  function obterNomeMaterial(
    id: number
  ) {
    return (
      materiais.find(
        (material) =>
          material.id === id
      )?.nome ??
      "Material não encontrado"
    );
  }

  function obterUnidadeMaterial(
    id: number
  ) {
    return (
      materiais.find(
        (material) =>
          material.id === id
      )?.unidade ??
      ""
    );
  }

  function formatarData(
    dataISO: string
  ) {
    if (!dataISO) {
      return "-";
    }

    const [
      ano,
      mes,
      dia,
    ] = dataISO.split("-");

    return `${dia}/${mes}/${ano}`;
  }

  /* ========================================
     INDICADORES
  ======================================== */

  const materiaisZerados =
    materiais.filter(
      (material) =>
        calcularEstoque(
          material.id
        ) === 0
    ).length;

  const materiaisBaixoEstoque =
    materiais.filter(
      (material) => {
        const estoque =
          calcularEstoque(
            material.id
          );

        return (
          estoque > 0 &&
          estoque <=
            material.estoqueMinimo
        );
      }
    ).length;

  const materiaisNormais =
    materiais.filter(
      (material) =>
        calcularEstoque(
          material.id
        ) >
        material.estoqueMinimo
    ).length;

  const historicoOrdenado =
    [
      ...movimentacoesMaterial,
    ].sort(
      (a, b) => {
        const comparacaoData =
          b.data.localeCompare(
            a.data
          );

        if (
          comparacaoData !== 0
        ) {
          return comparacaoData;
        }

        return (
          b.id - a.id
        );
      }
    );

  return (
    <div className="materiais-page">

      {/* CABEÇALHO */}

      <header className="materiais-header">

        <div>

          <h1>
            Materiais
          </h1>

          <p>
            Controle o estoque e as
            movimentações de materiais.
          </p>

        </div>

        <div className="materiais-header-acoes">

          <button
            type="button"
            className="movimentacao-button"
            disabled={
              materiais.length ===
              0
            }
            onClick={() =>
              abrirMovimentacao()
            }
          >
            Registrar movimentação
          </button>

          <button
            type="button"
            className="novo-material-button"
            onClick={
              abrirNovoMaterial
            }
          >
            + Novo material
          </button>

        </div>

      </header>

      {/* RESUMO */}

      <section className="materiais-resumo">

        <div className="materiais-resumo-card">

          <span>
            Materiais cadastrados
          </span>

          <strong>
            {materiais.length}
          </strong>

        </div>

        <div className="materiais-resumo-card">

          <span>
            Estoque normal
          </span>

          <strong className="estoque-numero-ok">
            {
              materiaisNormais
            }
          </strong>

        </div>

        <div className="materiais-resumo-card">

          <span>
            Estoque baixo
          </span>

          <strong className="estoque-numero-alerta">
            {
              materiaisBaixoEstoque
            }
          </strong>

        </div>

        <div className="materiais-resumo-card">

          <span>
            Sem estoque
          </span>

          <strong className="estoque-numero-erro">
            {
              materiaisZerados
            }
          </strong>

        </div>

      </section>

      {/* FORMULÁRIO MATERIAL */}

      {mostrarFormularioMaterial && (
        <div className="materiais-overlay">

          <div className="materiais-modal">

            <header className="materiais-modal-header">

              <div>

                <h2>
                  {idEmEdicao !== null
                    ? "Editar material"
                    : "Novo material"}
                </h2>

                <p>
                  Cadastre os dados
                  básicos do item.
                </p>

              </div>

              <button
                type="button"
                className="materiais-fechar"
                onClick={
                  fecharMaterial
                }
              >
                ×
              </button>

            </header>

            <form
              onSubmit={
                salvarMaterial
              }
            >

              <div className="materiais-campo">

                <label htmlFor="nomeMaterial">
                  Nome do material
                </label>

                <input
                  id="nomeMaterial"
                  type="text"
                  value={nome}
                  onChange={(event) =>
                    setNome(
                      event.target.value
                    )
                  }
                  placeholder="Ex: Talheres"
                  required
                />

              </div>

              <div className="materiais-duas-colunas">

                <div className="materiais-campo">

                  <label htmlFor="categoriaMaterial">
                    Categoria
                  </label>

                  <input
                    id="categoriaMaterial"
                    type="text"
                    value={
                      categoria
                    }
                    onChange={(event) =>
                      setCategoria(
                        event.target.value
                      )
                    }
                    placeholder="Ex: Cozinha"
                    required
                  />

                </div>

                <div className="materiais-campo">

                  <label htmlFor="unidadeMaterial">
                    Unidade de medida
                  </label>

                  <select
                    id="unidadeMaterial"
                    value={unidade}
                    onChange={(event) =>
                      setUnidade(
                        event.target.value
                      )
                    }
                    required
                  >

                    <option value="un">
                      Unidade (un)
                    </option>

                    <option value="kg">
                      Quilograma (kg)
                    </option>

                    <option value="g">
                      Grama (g)
                    </option>

                    <option value="L">
                      Litro (L)
                    </option>

                    <option value="mL">
                      Mililitro (mL)
                    </option>

                    <option value="caixa">
                      Caixa
                    </option>

                    <option value="pacote">
                      Pacote
                    </option>

                    <option value="rolo">
                      Rolo
                    </option>

                  </select>

                </div>

              </div>

              <div className="materiais-campo">

                <label htmlFor="estoqueMinimo">
                  Estoque mínimo
                </label>

                <input
                  id="estoqueMinimo"
                  type="number"
                  min="0"
                  step="1"
                  value={
                    estoqueMinimo
                  }
                  onChange={(event) =>
                    setEstoqueMinimo(
                      event.target.value
                    )
                  }
                  required
                />

                <small>
                  Quando o estoque atual
                  chegar neste valor ou
                  ficar abaixo dele, o
                  sistema mostrará
                  "Estoque baixo".
                </small>

              </div>

              <div className="materiais-modal-botoes">

                <button
                  type="button"
                  className="materiais-cancelar"
                  onClick={
                    fecharMaterial
                  }
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="materiais-salvar"
                >
                  {idEmEdicao !== null
                    ? "Salvar alterações"
                    : "Salvar material"}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {/* MOVIMENTAÇÃO */}

      {mostrarMovimentacao && (
        <div className="materiais-overlay">

          <div className="materiais-modal">

            <header className="materiais-modal-header">

              <div>

                <h2>
                  Movimentação de estoque
                </h2>

                <p>
                  Entrada aumenta o
                  estoque. Saída diminui.
                </p>

              </div>

              <button
                type="button"
                className="materiais-fechar"
                onClick={
                  fecharMovimentacao
                }
              >
                ×
              </button>

            </header>

            <form
              onSubmit={
                salvarMovimentacao
              }
            >

              <div className="materiais-campo">

                <label htmlFor="materialMovimentacao">
                  Material
                </label>

                <select
                  id="materialMovimentacao"
                  value={
                    materialMovimentacaoId
                  }
                  onChange={(event) =>
                    setMaterialMovimentacaoId(
                      event.target.value
                    )
                  }
                  required
                >

                  <option value="">
                    Selecione
                  </option>

                  {materiais.map(
                    (material) => (
                      <option
                        key={
                          material.id
                        }
                        value={
                          material.id
                        }
                      >
                        {material.nome}
                        {" — estoque atual: "}
                        {calcularEstoque(
                          material.id
                        )}{" "}
                        {
                          material.unidade
                        }
                      </option>
                    )
                  )}

                </select>

              </div>

              <div className="materiais-duas-colunas">

                <div className="materiais-campo">

                  <label htmlFor="tipoMovimentacao">
                    Tipo
                  </label>

                  <select
                    id="tipoMovimentacao"
                    value={
                      tipoMovimentacao
                    }
                    onChange={(event) =>
                      setTipoMovimentacao(
                        event.target.value as
                          | "Entrada"
                          | "Saída"
                      )
                    }
                  >

                    <option value="Entrada">
                      Entrada (+)
                    </option>

                    <option value="Saída">
                      Saída (-)
                    </option>

                  </select>

                </div>

                <div className="materiais-campo">

                  <label htmlFor="quantidadeMovimentacao">
                    Quantidade
                  </label>

                  <input
                    id="quantidadeMovimentacao"
                    type="number"
                    min="1"
                    step="1"
                    value={
                      quantidade
                    }
                    onChange={(event) =>
                      setQuantidade(
                        event.target.value
                      )
                    }
                    required
                  />

                </div>

              </div>

              <div className="materiais-campo">

                <label htmlFor="dataMovimentacao">
                  Data
                </label>

                <input
                  id="dataMovimentacao"
                  type="date"
                  max={
                    obterDataHoje()
                  }
                  value={data}
                  onChange={(event) =>
                    setData(
                      event.target.value
                    )
                  }
                  required
                />

              </div>

              <div className="materiais-campo">

                <label htmlFor="observacaoMovimentacao">
                  Observação
                </label>

                <textarea
                  id="observacaoMovimentacao"
                  value={
                    observacao
                  }
                  onChange={(event) =>
                    setObservacao(
                      event.target.value
                    )
                  }
                  placeholder="Ex: Utilizado no evento Juvenil"
                  rows={3}
                />

              </div>

              <div className="materiais-modal-botoes">

                <button
                  type="button"
                  className="materiais-cancelar"
                  onClick={
                    fecharMovimentacao
                  }
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className={
                    tipoMovimentacao ===
                    "Entrada"
                      ? "materiais-entrada-confirmar"
                      : "materiais-saida-confirmar"
                  }
                >
                  Confirmar{" "}
                  {tipoMovimentacao.toLowerCase()}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {/* ESTOQUE */}

      <section className="materiais-card">

        <div className="materiais-card-header">

          <h2>
            Estoque atual
          </h2>

          <span>
            {materiais.length} item(ns)
          </span>

        </div>

        {materiais.length ===
        0 ? (

          <div className="materiais-empty">

            <h3>
              Nenhum material cadastrado
            </h3>

            <p>
              Cadastre o primeiro
              material.
            </p>

          </div>

        ) : (

          <div className="materiais-table-container">

            <table className="materiais-table">

              <thead>
                <tr>
                  <th>Material</th>
                  <th>Categoria</th>
                  <th>Estoque atual</th>
                  <th>Estoque mínimo</th>
                  <th>Situação</th>
                  <th>Ações</th>
                </tr>
              </thead>

              <tbody>

                {materiais.map(
                  (material) => {
                    const estoque =
                      calcularEstoque(
                        material.id
                      );

                    const zerado =
                      estoque === 0;

                    const baixo =
                      estoque > 0 &&
                      estoque <=
                        material.estoqueMinimo;

                    return (
                      <tr
                        key={
                          material.id
                        }
                      >

                        <td>
                          <strong>
                            {
                              material.nome
                            }
                          </strong>
                        </td>

                        <td>
                          {
                            material.categoria
                          }
                        </td>

                        <td>
                          <strong>
                            {estoque}
                          </strong>{" "}
                          {
                            material.unidade
                          }
                        </td>

                        <td>
                          {
                            material.estoqueMinimo
                          }{" "}
                          {
                            material.unidade
                          }
                        </td>

                        <td>

                          <span
                            className={
                              zerado
                                ? "estoque-status estoque-status-zerado"
                                : baixo
                                  ? "estoque-status estoque-status-baixo"
                                  : "estoque-status estoque-status-normal"
                            }
                          >
                            {zerado
                              ? "Sem estoque"
                              : baixo
                                ? "Estoque baixo"
                                : "Normal"}
                          </span>

                        </td>

                        <td>

                          <div className="materiais-acoes">

                            <button
                              type="button"
                              className="material-entrada"
                              onClick={() =>
                                abrirMovimentacao(
                                  material.id,
                                  "Entrada"
                                )
                              }
                            >
                              Entrada
                            </button>

                            <button
                              type="button"
                              className="material-saida"
                              disabled={
                                estoque === 0
                              }
                              onClick={() =>
                                abrirMovimentacao(
                                  material.id,
                                  "Saída"
                                )
                              }
                            >
                              Saída
                            </button>

                            <button
                              type="button"
                              className="material-editar"
                              onClick={() =>
                                editarMaterial(
                                  material
                                )
                              }
                            >
                              Editar
                            </button>

                            <button
                              type="button"
                              className="material-excluir"
                              onClick={() =>
                                removerMaterial(
                                  material.id
                                )
                              }
                            >
                              Excluir
                            </button>

                          </div>

                        </td>

                      </tr>
                    );
                  }
                )}

              </tbody>

            </table>

          </div>

        )}

      </section>

      {/* HISTÓRICO */}

      <section className="materiais-card materiais-historico">

        <div className="materiais-card-header">

          <h2>
            Histórico de movimentações
          </h2>

          <span>
            {
              movimentacoesMaterial.length
            }{" "}
            lançamento(s)
          </span>

        </div>

        {historicoOrdenado.length ===
        0 ? (

          <div className="materiais-empty">

            <h3>
              Nenhuma movimentação
            </h3>

            <p>
              As entradas e saídas
              aparecerão aqui.
            </p>

          </div>

        ) : (

          <div className="materiais-table-container">

            <table className="materiais-table">

              <thead>
                <tr>
                  <th>Data</th>
                  <th>Material</th>
                  <th>Tipo</th>
                  <th>Quantidade</th>
                  <th>Observação</th>
                </tr>
              </thead>

              <tbody>

                {historicoOrdenado.map(
                  (movimentacao) => (

                    <tr
                      key={
                        movimentacao.id
                      }
                    >

                      <td>
                        {formatarData(
                          movimentacao.data
                        )}
                      </td>

                      <td>
                        {obterNomeMaterial(
                          movimentacao.materialId
                        )}
                      </td>

                      <td>

                        <span
                          className={
                            movimentacao.tipo ===
                            "Entrada"
                              ? "movimentacao-tipo movimentacao-entrada"
                              : "movimentacao-tipo movimentacao-saida"
                          }
                        >
                          {
                            movimentacao.tipo
                          }
                        </span>

                      </td>

                      <td>
                        {movimentacao.tipo ===
                        "Entrada"
                          ? "+"
                          : "-"}
                        {
                          movimentacao.quantidade
                        }{" "}
                        {obterUnidadeMaterial(
                          movimentacao.materialId
                        )}
                      </td>

                      <td>
                        {movimentacao.observacao ||
                          "-"}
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

export default Materiais;