import { useEffect, useState } from "react";
import { useSession } from "../../auth/session";
import { enablePush, pushAvailable, pushPermission, watchTokenRefresh, type PushPermission } from "../../push/push";
import { t } from "../../i18n";

/** Pede a permissão só depois de explicar o benefício (diretriz das lojas). */
export function PushCard() {
  const { request } = useSession();
  const [permission, setPermission] = useState<PushPermission | "loading">("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let stopWatching = () => {};
    void (async () => {
      const current = await pushPermission().catch(() => "unavailable" as const);
      // Já autorizado: registra/atualiza o token deste aparelho em silêncio.
      if (current === "granted") {
        setPermission(await enablePush(request).catch(() => "granted" as const));
        stopWatching = watchTokenRefresh(request);
      } else {
        setPermission(current);
      }
    })();
    return () => stopWatching();
  }, [request]);

  if (!pushAvailable) {
    return (
      <section className="card owner-card">
        <h2 className="card__title">{t("push.title")}</h2>
        <p className="muted">{t("push.webOnly")}</p>
      </section>
    );
  }
  if (permission === "loading") return null;

  return (
    <section className="card owner-card">
      <h2 className="card__title">{t("push.title")}</h2>
      {permission === "granted" && <p className="muted">{t("push.enabled")}</p>}
      {permission === "denied" && <p className="muted">{t("push.denied")}</p>}
      {permission === "prompt" && (
        <>
          <p className="muted">{t("push.explain")}</p>
          <button
            type="button"
            className="button button--primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setPermission(await enablePush(request).catch(() => "denied" as const));
              setBusy(false);
            }}
          >
            {t("push.enable")}
          </button>
        </>
      )}
    </section>
  );
}
