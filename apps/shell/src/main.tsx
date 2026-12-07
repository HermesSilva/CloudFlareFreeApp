import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App as CapacitorApp } from "@capacitor/app";
import "./generated/brand.css";
import "./styles/app.css";
import { App } from "./App";
import { SessionProvider } from "./auth/session";
import { platform } from "./platform";

// Android: voltar na tela raiz minimiza em vez de fechar (preserva a sessão em memória).
if (platform === "android") {
  void CapacitorApp.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else void CapacitorApp.minimizeApp();
  });
}

const root = document.getElementById("root");
if (!root) throw new Error("#root não encontrado.");

createRoot(root).render(
  <StrictMode>
    <SessionProvider>
      <App />
    </SessionProvider>
  </StrictMode>,
);
