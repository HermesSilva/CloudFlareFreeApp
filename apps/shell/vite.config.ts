import { readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const identityDir = join(import.meta.dirname, "..", "..", "identity");
const readIdentity = (file: string) => JSON.parse(readFileSync(join(identityDir, file), "utf8"));

/**
 * Injeta nome, descrição e cor no index.html a partir de identity/.
 * A CSP da versão web vai como cabeçalho HTTP (public/_headers, gerado pelo configure):
 * em <meta> ela bloquearia o script de ponte que o Capacitor injeta no app nativo.
 */
function identityHtml(): Plugin {
  return {
    name: "identity-html",
    transformIndexHtml(html) {
      const app = readIdentity("app.json");
      const brand = readIdentity("brand.json");
      const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
      return html
        .replaceAll("%APP_NAME%", escape(app.name))
        .replaceAll("%APP_DESCRIPTION%", escape(app.description))
        .replaceAll("%APP_LOCALE%", escape(app.locale))
        .replaceAll("%THEME_COLOR%", escape(brand.colors.primary));
    },
  };
}

export default defineConfig({
  plugins: [react(), identityHtml()],
  build: {
    target: ["es2022", "safari16", "chrome111"],
    // Sem sourcemap: tudo em dist/ é publicado no Static Assets e ficaria público.
    sourcemap: false,
  },
  // Desenvolvimento web: /api vai para o `wrangler dev` local (mesma origem, como em produção).
  server: { port: 5173, strictPort: true, proxy: { "/api": "http://localhost:8787" } },
});
