import { Navigate, Route, Routes } from "react-router";
import type { ReactNode } from "react";
import CadastrosBanco from "./components/CadastrosBanco";
import GestaoComplementar from "./components/GestaoComplementar";
import OperacaoEquipes from "./components/OperacaoEquipes";
import DashboardBanco from "./pages/DashboardBanco";
import MainLayout from "./layouts/MainLayout";
import { ChamaFeProvider } from "./contexts/ChamaFeContext";
import ReciclagemBanco from "./components/ReciclagemBanco";
import Membros from "./pages/Membros";
import CensoCelulas from "./pages/CensoCelulas";

// Apenas módulos sem integração confirmada usam dados locais e permanecem sinalizados como legados.
// O contexto local não é montado no login, no dashboard ou nos cadastros PostgreSQL.
function ModuloLegado({ children }: { children: ReactNode }) {
  return (
    <ChamaFeProvider>
      <div role="status" style={{ margin: "16px 24px", padding: "12px 16px", background: "#fff3df", border: "1px solid #e0bb78", borderRadius: 8, color: "#533b17", lineHeight: 1.5 }}>
        <strong>Módulo em migração:</strong> esta página ainda usa dados deste navegador (localStorage),
        não os cadastros do PostgreSQL. Não utilize dados pessoais reais nem considere os números como oficiais.
        Para cadastros definitivos, use os módulos identificados como PostgreSQL no menu.
      </div>
      {children}
    </ChamaFeProvider>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route element={<MainLayout />}>
        <Route path="/dashboard" element={<DashboardBanco />} />
        <Route path="/pessoas" element={<CadastrosBanco abaInicial="pessoas" />} />
        <Route path="/eventos" element={<CadastrosBanco abaInicial="eventos" />} />
        <Route path="/servos" element={<CadastrosBanco abaInicial="servos" />} />
        <Route path="/campistas" element={<GestaoComplementar papel="ADMIN_GERAL" abaInicial="campistas" />} />
        <Route path="/reciclagem" element={<ReciclagemBanco />} />
        <Route path="/equipes" element={<OperacaoEquipes />} />
        <Route path="/celulas" element={<GestaoComplementar papel="ADMIN_GERAL" abaInicial="celulas" />} />
        <Route path="/membros" element={<ModuloLegado><Membros /></ModuloLegado>} />
        <Route path="/censo-celulas" element={<ModuloLegado><CensoCelulas /></ModuloLegado>} />
        <Route path="/materiais" element={<GestaoComplementar papel="ADMIN_GERAL" abaInicial="materiais" />} />
        <Route path="/relatorios" element={<GestaoComplementar papel="ADMIN_GERAL" abaInicial="relatorios" />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
