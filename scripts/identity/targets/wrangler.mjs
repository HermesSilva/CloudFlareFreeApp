// Gera api/wrangler.jsonc a partir da identidade.
import { join } from "node:path";
import { ROOT } from "../load.mjs";
import { writeGenerated } from "../write.mjs";

// D1 exige um id; para desenvolvimento local qualquer UUID serve até criar o banco real.
const LOCAL_ONLY_D1_ID = "00000000-0000-4000-8000-000000000000";

export function writeWranglerConfig({ app, cloudflare, auth, derived }) {
  const config = {
    $schema: "node_modules/wrangler/config-schema.json",
    name: cloudflare.workerName,
    ...(cloudflare.accountId ? { account_id: cloudflare.accountId } : {}),
    main: "src/index.ts",
    compatibility_date: cloudflare.compatibilityDate,
    workers_dev: !cloudflare.customDomain,
    ...(cloudflare.customDomain ? { routes: [{ pattern: cloudflare.customDomain, custom_domain: true }] } : {}),
    assets: {
      directory: "../apps/shell/dist",
      binding: "ASSETS",
      not_found_handling: "single-page-application",
      run_worker_first: ["/api/*"],
    },
    d1_databases: [
      {
        binding: "DB",
        database_name: cloudflare.d1.name,
        database_id: cloudflare.d1.id || LOCAL_ONLY_D1_ID,
        migrations_dir: "migrations",
      },
    ],
    vars: {
      APP_SLUG: app.slug,
      ALLOWED_ORIGINS: derived.allowedOrigins.join(","),
      GOOGLE_CLIENT_IDS: auth.google.enabled ? derived.googleClientIds.join(",") : "",
      APPLE_AUDIENCES: auth.apple.enabled ? derived.appleAudiences.join(",") : "",
      ACCESS_TOKEN_TTL_SECONDS: String(auth.session.accessTokenTtlSeconds),
      REFRESH_TOKEN_TTL_DAYS: String(auth.session.refreshTokenTtlDays),
    },
    observability: { enabled: true },
  };

  const header =
    "// GERADO por `npm run configure` a partir de identity/*.json — não edite à mão.\n" +
    "// Segredos (JWT_SECRET) ficam fora daqui: `wrangler secret put JWT_SECRET` / api/.dev.vars.\n";
  return writeGenerated(join(ROOT, "api", "wrangler.jsonc"), header + JSON.stringify(config, null, 2) + "\n");
}
