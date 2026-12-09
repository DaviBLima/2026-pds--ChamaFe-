import { useState } from "react";
import { useChamaFe } from "../contexts/ChamaFeContext";

type Gravidade = "erro" | "aviso";

type Problema = {
  area: string;
  gravidade: Gravidade;
  descricao: string;
};

// Verificação somente de leitura.
// Não modifica localStorage ou registros.

export default function PainelIntegridade() {
  const {
    pessoas,
    eventos,
    campistas,
    servos,
    escalas,
    registrosReciclagem,
    celulas,
    membrosCelula,
    materiais,
    movimentacoesMaterial,
  } = useChamaFe();

  const [aberto, setAberto] = useState(false);

  const problemas: Problema[] = [];

  function avisar(
    area: string,
    descricao: string,
    gravidade: Gravidade = "erro"
  ) {
    problemas.push({ area, descricao, gravidade });
  }

  const pessoasIds = new Set(pessoas.map((x) => x.id));
  const servosIds = new Set(servos.map((x) => x.id));
  const celulasIds = new Set(celulas.map((x) => x.id));
  const materiaisIds = new Set(materiais.map((x) => x.id));
  const eventosPorId = new Map(
    eventos.map((x) => [x.id, x])
  );

  // SERVOS

  for (const servo of servos) {
    if (!pessoasIds.has(servo.pessoaId)) {
      avisar(
        "Servos",
        `Servo #${servo.id}: pessoa #${servo.pessoaId} não existe.`
      );
    }
  }

  // ESCALAS

  for (const escala of escalas) {
    const evento = eventosPorId.get(escala.eventoId);

    if (!evento) {
      avisar(
        "Equipes",
        `Escala #${escala.id}: evento #${escala.eventoId} não encontrado.`
      );
    } else if (evento.status === "Cancelado") {
      avisar(
        "Equipes",
        `Escala #${escala.id}: vinculada ao evento cancelado #${evento.id}.`,
        "aviso"
      );
    }

    if (!servosIds.has(escala.servoId)) {
      avisar(
        "Equipes",
        `Escala #${escala.id}: servo #${escala.servoId} não encontrado.`
      );
    }
  }

  // CONFLITOS ENTRE ESCALAS

  for (let i = 0; i < escalas.length; i++) {
    for (let j = i + 1; j < escalas.length; j++) {
      const a = escalas[i];
      const b = escalas[j];

      if (a.servoId !== b.servoId) continue;

      if (a.eventoId === b.eventoId) {
        avisar(
          "Equipes",
          `Escalas #${a.id} e #${b.id}: servo duplicado no evento #${a.eventoId}.`
        );
        continue;
      }

      const eventoA = eventosPorId.get(a.eventoId);
      const eventoB = eventosPorId.get(b.eventoId);

      if (!eventoA || !eventoB) continue;

      if (
        eventoA.status === "Cancelado" ||
        eventoB.status === "Cancelado"
      ) {
        continue;
      }

      if (
        eventoA.dataInicio &&
        eventoA.dataFim &&
        eventoB.dataInicio &&
        eventoB.dataFim &&
        eventoA.dataInicio <= eventoB.dataFim &&
        eventoB.dataInicio <= eventoA.dataFim
      ) {
        avisar(
          "Equipes",
          `Escalas #${a.id} e #${b.id}: servo #${a.servoId} em eventos simultâneos.`
        );
      }
    }
  }

  // CAMPISTAS

  const aprovadosPorEvento = new Map<number, number>();
  const inscricoesVistas = new Set<string>();

  for (const campista of campistas) {
    const evento = eventosPorId.get(campista.eventoId);

    if (!evento) {
      avisar(
        "Campistas",
        `Inscrição #${campista.id}: evento #${campista.eventoId} não encontrado.`
      );
    } else if (evento.tipoEvento !== "Acampamento") {
      avisar(
        "Campistas",
        `Inscrição #${campista.id}: evento #${evento.id} não é Acampamento.`
      );
    }

    if (!pessoasIds.has(campista.pessoaId)) {
      avisar(
        "Campistas",
        `Inscrição #${campista.id}: pessoa #${campista.pessoaId} não encontrada.`
      );
    }

    const chave = `${campista.pessoaId}:${campista.eventoId}`;

    if (inscricoesVistas.has(chave)) {
      avisar(
        "Campistas",
        `Inscrição #${campista.id}: pessoa duplicada no evento #${campista.eventoId}.`
      );
    }

    inscricoesVistas.add(chave);

    if (campista.statusInscricao === "Aprovado") {
      aprovadosPorEvento.set(
        campista.eventoId,
        (aprovadosPorEvento.get(campista.eventoId) ?? 0) + 1
      );
    }
  }

  // EVENTOS

  for (const evento of eventos) {
    const aprovados = aprovadosPorEvento.get(evento.id) ?? 0;

    if (aprovados > evento.limiteParticipantes) {
      avisar(
        "Eventos",
        `Evento #${evento.id}: ${aprovados} aprovados para limite de ${evento.limiteParticipantes}.`
      );
    }

    if (
      !evento.dataInicio ||
      !evento.dataFim ||
      evento.dataInicio > evento.dataFim
    ) {
      avisar(
        "Eventos",
        `Evento #${evento.id}: período de datas inválido.`
      );
    }
  }

  // RECICLAGEM

  const participacoesVistas = new Set<string>();

  for (const registro of registrosReciclagem) {
    if (!servosIds.has(registro.servoId)) {
      avisar(
        "Reciclagem",
        `Registro #${registro.id}: servo #${registro.servoId} não encontrado.`
      );
    }

    if (registro.eventoId === null) {
      avisar(
        "Reciclagem",
        `Registro antigo #${registro.id}: ainda sem evento vinculado.`,
        "aviso"
      );
      continue;
    }

    const evento = eventosPorId.get(registro.eventoId);

    if (!evento) {
      avisar(
        "Reciclagem",
        `Registro #${registro.id}: evento #${registro.eventoId} não encontrado.`
      );
    } else {
      if (evento.tipoEvento !== "Reciclagem") {
        avisar(
          "Reciclagem",
          `Registro #${registro.id}: evento #${evento.id} não é Reciclagem.`
        );
      }

      if (evento.status !== "Encerrado") {
        avisar(
          "Reciclagem",
          `Registro #${registro.id}: evento #${evento.id} não encerrado.`,
          "aviso"
        );
      }

      if (
        Number(evento.dataInicio.slice(0, 4)) !== registro.ano
      ) {
        avisar(
          "Reciclagem",
          `Registro #${registro.id}: ano diferente do evento #${evento.id}.`
        );
      }
    }

    const chave = `${registro.servoId}:${registro.eventoId}`;

    if (participacoesVistas.has(chave)) {
      avisar(
        "Reciclagem",
        `Registro #${registro.id}: servo duplicado no evento #${registro.eventoId}.`
      );
    }

    participacoesVistas.add(chave);
  }

  // MEMBROS DE CÉLULAS

  const ativosPorPessoa = new Map<number, number>();

  for (const membro of membrosCelula) {
    if (!pessoasIds.has(membro.pessoaId)) {
      avisar(
        "Membros",
        `Vínculo #${membro.id}: pessoa #${membro.pessoaId} não encontrada.`
      );
    }

    if (!celulasIds.has(membro.celulaId)) {
      avisar(
        "Membros",
        `Vínculo #${membro.id}: célula #${membro.celulaId} não encontrada.`
      );
    }

    if (membro.eventoOrigemId !== null) {
      const evento = eventosPorId.get(membro.eventoOrigemId);

      if (!evento) {
        avisar(
          "Membros",
          `Vínculo #${membro.id}: evento de origem #${membro.eventoOrigemId} não encontrado.`
        );
      } else if (evento.tipoEvento !== "Acampamento") {
        avisar(
          "Membros",
          `Vínculo #${membro.id}: origem #${evento.id} não é Acampamento.`
        );
      }
    }

    if (membro.status === "Ativo") {
      const total =
        (ativosPorPessoa.get(membro.pessoaId) ?? 0) + 1;

      ativosPorPessoa.set(membro.pessoaId, total);

      if (total === 2) {
        avisar(
          "Membros",
          `Pessoa #${membro.pessoaId}: mais de um vínculo ativo em células.`
        );
      }
    }
  }

  // MATERIAIS

  for (const movimentacao of movimentacoesMaterial) {
    if (!materiaisIds.has(movimentacao.materialId)) {
      avisar(
        "Materiais",
        `Movimentação #${movimentacao.id}: material #${movimentacao.materialId} não encontrado.`
      );
    }
  }

  // RESUMO

  const erros = problemas.filter(
    (item) => item.gravidade === "erro"
  ).length;

  const avisos = problemas.length - erros;

  const cor = erros
    ? "#9f1239"
    : avisos
    ? "#92400e"
    : "#166534";

  const fundo = erros
    ? "#fff1f2"
    : avisos
    ? "#fffbeb"
    : "#f0fdf4";

  const borda = erros
    ? "#fecdd3"
    : avisos
    ? "#fde68a"
    : "#bbf7d0";

  return (
    <section
      aria-label="Integridade dos dados"
      style={{
        background: fundo,
        border: `1px solid ${borda}`,
        borderRadius: 10,
        padding: 18,
        marginBottom: 24,
        color: "#292524",
      }}
    >
      <div
        style={{
          display: "flex",
          gap: 12,
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
        }}
      >
        <div>
          <strong
            style={{
              display: "block",
              color: cor,
              fontSize: 15,
            }}
          >
            Integridade dos dados
          </strong>

          <span style={{ fontSize: 13, lineHeight: 1.6 }}>
            {problemas.length === 0
              ? "Nenhuma inconsistência detectada nas verificações disponíveis."
              : `${erros} erro(s) e ${avisos} aviso(s) encontrado(s).`}
          </span>
        </div>

        {problemas.length > 0 && (
          <button
            type="button"
            onClick={() => setAberto((anterior) => !anterior)}
            aria-expanded={aberto}
            style={{
              background: "#fff",
              color: cor,
              border: `1px solid ${borda}`,
              padding: "9px 13px",
              borderRadius: 7,
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            {aberto ? "Ocultar detalhes" : "Ver inconsistências"}
          </button>
        )}
      </div>

      {aberto && problemas.length > 0 && (
        <div
          style={{
            marginTop: 14,
            borderTop: `1px solid ${borda}`,
            paddingTop: 12,
          }}
        >
          <p
            style={{
              fontSize: 12,
              margin: "0 0 10px",
            }}
          >
            Verificação somente de leitura. Confira o
            histórico real antes de corrigir os registros.
          </p>

          <ul
            style={{
              paddingLeft: 20,
              margin: 0,
              display: "grid",
              gap: 8,
              fontSize: 13,
              lineHeight: 1.5,
            }}
          >
            {problemas.slice(0, 50).map((problema, index) => (
              <li key={`${problema.area}-${index}`}>
                <strong>
                  {problema.gravidade === "erro"
                    ? "Erro"
                    : "Aviso"}{" "}
                  · {problema.area}:
                </strong>{" "}
                {problema.descricao}
              </li>
            ))}
          </ul>

          {problemas.length > 50 && (
            <p style={{ fontSize: 12, marginBottom: 0 }}>
              Há mais {problemas.length - 50} ocorrências.
              Corrija os registros identificados e verifique
              novamente.
            </p>
          )}
        </div>
      )}
    </section>
  );
}