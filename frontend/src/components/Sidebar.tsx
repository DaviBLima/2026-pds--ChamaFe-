import { useEffect, useState } from "react"; // CHAMAFE_CUIDADOS_30
import { NavLink } from "react-router";
// CHAMAFE_FLUXO_CLARO_25: rota antiga preservada sob opções adicionais.
import "./Sidebar.css";

export type PapelMenu = "ADMIN_GERAL" | "COORDENADOR" | "PESSOA";
export type SecaoMenu = "sistema" | "gerenciar" | "cadastros" | "operacao" | "gestao" | "senha" | "pessoa_inscricoes" | "pessoa_historico" | "pessoa_dados" | "pessoa_saude";

type SidebarProps = {
  usuario: { email: string; papel: PapelMenu };
  secao: SecaoMenu;
  onSelecionar: (secao: SecaoMenu) => void;
  onSair: () => void;
};

const rotas = [
  { to: "/dashboard", label: "Início" },
  { to: "/pessoas", label: "Pessoas" },
  { to: "/eventos", label: "Eventos" },
  { to: "/campistas", label: "Campistas" },
  { to: "/servos", label: "Servos" },
  { to: "/reciclagem", label: "Reciclagem" },
  { to: "/celulas", label: "Células" },
  { to: "/membros", label: "Membros" },
  { to: "/censo-celulas", label: "Censo de células" },
  { to: "/materiais", label: "Materiais" },
  { to: "/relatorios", label: "Relatórios" },
] as const;

export default function Sidebar({ usuario, secao, onSelecionar, onSair }: SidebarProps) {
  const admin = usuario.papel === "ADMIN_GERAL";
  const coordenador = usuario.papel === "COORDENADOR";
  const [totalApoios,setTotalApoios]=useState(0);
  const [apoiosIndisponiveis,setApoiosIndisponiveis]=useState(false);
  useEffect(()=>{
    if(!admin&&!coordenador)return;
    let ativo=true;
    async function carregarAvisos(){
      try {
        const resposta=await fetch('/api/gestao/saude/avisos',{credentials:'include',cache:'no-store'});
        if(!resposta.ok)throw new Error('Avisos indisponíveis');
        const dados=await resposta.json() as {eventos:Array<{quantidade:number}>};
        if(ativo){setTotalApoios(dados.eventos.reduce((n,e)=>n+e.quantidade,0));setApoiosIndisponiveis(false);}
      }catch{if(ativo){setTotalApoios(0);setApoiosIndisponiveis(true);}}
    }
    void carregarAvisos();
    // Atualização moderada: não depende de serviços externos ou notificações push.
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void carregarAvisos();},180000);
    function aoVoltar(){if(document.visibilityState==='visible')void carregarAvisos();}
    document.addEventListener('visibilitychange',aoVoltar);
    return()=>{ativo=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',aoVoltar);};
  },[admin,coordenador]);
  const papel = admin ? "Administrador Geral" : coordenador ? "Coordenador" : "Pessoa";

  function acao(destino: SecaoMenu, titulo: string) {
    const ativo = secao === destino;
    return <button
      key={destino}
      type="button"
      className={`menu-item ${ativo ? "active" : ""}`}
      aria-current={ativo ? "page" : undefined}
      onClick={() => onSelecionar(destino)}
    >{titulo}</button>;
  }

  return <aside className="sidebar cf-sidebar-unificada" aria-label="Menu do ChamaFé">
    <div className="sidebar-logo">
      <h2>ChamaFé</h2>
      <span>Gestão paroquial</span>
    </div>

    <div className="cf-sidebar-identidade">
      <span className="cf-sidebar-identidade-titulo">Conta conectada</span>
      <strong>{usuario.email}</strong>
      <span className="cf-sidebar-papel">{papel}</span>
    </div>

    <nav className="sidebar-menu" aria-label="Navegação principal">
      {(admin || coordenador) && <>
        <span className="cf-sidebar-grupo">Para organizar eventos</span>
        {acao("operacao", "Organizar equipes")}
      </>}
      {usuario.papel === "PESSOA" ? <>
        <span className="cf-sidebar-grupo">Meus eventos</span>
        {acao("sistema", "Eventos disponíveis")}
        {acao("pessoa_inscricoes", "Minhas inscrições")}
        {acao("pessoa_historico", "Meu histórico")}
        <span className="cf-sidebar-grupo">Minhas informações</span>
        {acao("pessoa_dados", "Meus dados")}
        {acao("pessoa_saude", "Saúde e emergência")}
      </> : <>
      <span className="cf-sidebar-grupo">Outras páginas</span>
      {admin ? rotas.map(item =>
        <NavLink
          key={item.to}
          to={item.to}
          end
          onClick={() => onSelecionar("sistema")}
          className={({ isActive }: { isActive: boolean }) =>
            `menu-item ${isActive && secao === "sistema" ? "active" : ""}`}
        >{item.label}</NavLink>
      ) : acao("sistema", "Meus eventos")}
      </>}

      {(admin || coordenador) && <>
        <span className="cf-sidebar-grupo">Organização</span>
        {apoiosIndisponiveis&&<div role="alert" className="cf-sidebar-apoio">
          <strong>Não foi possível conferir os avisos de apoio.</strong>
          <button type="button" onClick={()=>onSelecionar('gestao')}>Abrir cuidados dos eventos</button>
        </div>}
        {totalApoios>0&&<div role="status" className="cf-sidebar-apoio">
          <strong>Atenção especial</strong>
          <span>{totalApoios} {totalApoios===1?'solicitação de apoio nos eventos.':'solicitações de apoio nos eventos.'}</span>
          <button type="button" onClick={()=>onSelecionar('gestao')}>Ver avisos</button>
        </div>}
        {admin && acao("cadastros", "Cadastros no banco")}
        {acao("gestao", "Gestão e relatórios")}
        {admin && acao("gerenciar", "Gerenciar acessos")}
      </>}

      {admin && <details className="cf-sidebar-legado">
        <summary>Lista antiga de equipes</summary>
        <NavLink
          to="/equipes"
          onClick={() => onSelecionar("sistema")}
          className={({ isActive }: { isActive: boolean }) =>
            `menu-item ${isActive && secao === "sistema" ? "active" : ""}`}
        >Abrir equipes do cadastro antigo</NavLink>
      </details>}
      <span className="cf-sidebar-grupo">Minha conta</span>
      {acao("senha", "Alterar minha senha")}
    </nav>

    <div className="sidebar-footer">
      <button type="button" className="logout-button" onClick={onSair}>Sair do sistema</button>
    </div>
  </aside>;
}
