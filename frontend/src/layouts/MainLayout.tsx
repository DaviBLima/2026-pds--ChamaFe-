import { Outlet } from "react-router";
import "./MainLayout.css";

// O menu unificado e renderizado pelo PortalAcesso para todos os perfis.
// Aqui ficam apenas as rotas das paginas legadas do Administrador Geral.
export default function MainLayout() {
  return <div className="main-layout">
    <main className="main-area" id="conteudo-principal"><Outlet /></main>
  </div>;
}
