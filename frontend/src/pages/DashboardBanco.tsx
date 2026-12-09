import { useEffect, useState } from "react";
import { Link } from "react-router";
import "./DashboardBanco.css";

type Resumo = {
  pessoas: number; eventos: number; eventos_em_aberto: number; servos: number;
  campistas: number; escalas: number; celulas: number; materiais: number;
  usuarios_ativos: number;
};

const API = "/api";

export default function DashboardBanco() {
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [recarregar, setRecarregar] = useState(0);

  useEffect(() => {
    const controle = new AbortController();
    setCarregando(true);
    setErro("");
    fetch(`${API}/cadastro/resumo`, { credentials: "include", signal: controle.signal })
      .then(async (resposta) => {
        if (!resposta.ok) throw new Error(resposta.status === 401
          ? "Sessão expirada: entre novamente no sistema."
          : `Falha ao consultar banco (HTTP ${resposta.status}).`);
        return (await resposta.json()) as Resumo;
      })
      .then((dados) => { if (!controle.signal.aborted) setResumo(dados); })
      .catch((e: unknown) => { if (!controle.signal.aborted) setErro(e instanceof Error ? e.message : "Erro de rede"); })
      .finally(() => { if (!controle.signal.aborted) setCarregando(false); });
    return () => controle.abort();
  }, [recarregar]);

  const itens = resumo ? [
    { titulo: "Pessoas", numero: resumo.pessoas, caminho: "/pessoas" },
    { titulo: "Eventos", numero: resumo.eventos, caminho: "/eventos" },
    { titulo: "Eventos em aberto", numero: resumo.eventos_em_aberto, caminho: "/eventos" },
    { titulo: "Servos", numero: resumo.servos, caminho: "/servos" },
    { titulo: "Campistas (banco)", numero: resumo.campistas },
    { titulo: "Escalas (banco)", numero: resumo.escalas },
    { titulo: "Células (banco)", numero: resumo.celulas },
    { titulo: "Materiais (banco)", numero: resumo.materiais },
    { titulo: "Contas ativas", numero: resumo.usuarios_ativos },
  ] : [];

  return <main className="cf-dashboard-banco">
    <header className="cf-dashboard-topo">
      <div><p className="cf-dashboard-marcador">ChamaFé · Administração</p><h1>Visão geral</h1>
        <p>Números obtidos diretamente do PostgreSQL. Atualize para consultar os dados mais recentes.</p></div>
      <button type="button" onClick={() => setRecarregar(x => x + 1)} disabled={carregando}>
        {carregando ? "Consultando..." : "Atualizar"}
      </button>
    </header>
    {erro && <div role="alert" className="cf-dashboard-erro">{erro}</div>}
    {carregando && !resumo && <p>Consultando o banco...</p>}
    {resumo && <div className="cf-dashboard-grade">{itens.map(item =>
      <div className="cf-dashboard-cartao" key={item.titulo}>
        <span>{item.titulo}</span><strong>{item.numero.toLocaleString("pt-BR")}</strong>
        {item.caminho ? <Link to={item.caminho}>Abrir cadastro</Link> : <small>Contagem real no banco</small>}
      </div>)}</div>}
    <div className="cf-dashboard-nota">As páginas Pessoas, Eventos e Servos agora usam a API autenticada.
      Os módulos restantes continuam identificados como legados e ainda serão integrados. Não use dados reais de pessoas nesta instalação de desenvolvimento.</div>
  </main>;
}
