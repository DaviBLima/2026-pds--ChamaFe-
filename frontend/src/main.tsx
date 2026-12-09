import PortalAcesso from "./components/PortalAcesso";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App.tsx";
import "./index.css";

import "./styles/ChamaFeAcessivel.css";

// O cadastro legado só é carregado dentro das rotas explicitamente marcadas.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <PortalAcesso><App /></PortalAcesso>
    </BrowserRouter>
  </StrictMode>,
);
