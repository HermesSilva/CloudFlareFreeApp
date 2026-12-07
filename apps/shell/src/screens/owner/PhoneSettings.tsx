import { useEffect, useState } from "react";
import { E164Phone, OwnerSettings } from "@app/contracts";
import { useSession } from "../../auth/session";
import { t, type TextKey } from "../../i18n";

/** Telefone do dono: começa com o valor de identity/owner.json e passa a viver no banco ao ser trocado. */
export function PhoneSettings() {
  const { request } = useSession();
  const [settings, setSettings] = useState<OwnerSettings | null>(null);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ key: TextKey; error: boolean } | null>(null);

  useEffect(() => {
    void request("/owner/settings", OwnerSettings)
      .then((s) => {
        setSettings(s);
        setPhone(s.phone ?? "");
      })
      .catch(() => setMessage({ key: "error.generic", error: true }));
  }, [request]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const value = phone.replace(/[\s()-]/g, "");
    if (!E164Phone.safeParse(value).success) {
      setMessage({ key: "phone.invalid", error: true });
      return;
    }
    setBusy(true);
    try {
      const updated = await request("/owner/settings", OwnerSettings, { method: "PUT", body: { phone: value } });
      setSettings(updated);
      setPhone(updated.phone ?? "");
      setMessage({ key: "phone.saved", error: false });
    } catch {
      setMessage({ key: "error.generic", error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card owner-card">
      <h2 className="card__title">{t("phone.title")}</h2>
      <form className="phone-form" onSubmit={(e) => void save(e)} noValidate>
        <label className="visually-hidden" htmlFor="owner-phone">
          {t("phone.title")}
        </label>
        <input
          id="owner-phone"
          className="input"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+5511999998888"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          aria-describedby="owner-phone-help"
        />
        <button type="submit" className="button button--primary" disabled={busy || !settings}>
          {t("phone.save")}
        </button>
      </form>
      <p id="owner-phone-help" className="muted small">
        {t("phone.help")}{" "}
        {settings?.phoneSource === "identity" && t("phone.fromIdentity")}
        {settings?.phoneSource === "database" && t("phone.fromDatabase")}
      </p>
      {message && (
        <p className={`notice ${message.error ? "notice--error" : ""}`} role="status">
          {t(message.key)}
        </p>
      )}
    </section>
  );
}
