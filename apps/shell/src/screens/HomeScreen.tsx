import { useState } from "react";
import type { UserProfile } from "@app/contracts";
import { identity } from "../generated/identity";
import { useSession } from "../auth/session";
import { t } from "../i18n";
import { OwnerPanel } from "./owner/OwnerPanel";

function initials(user: UserProfile): string {
  const source = user.name ?? user.email ?? "?";
  return source
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

export function HomeScreen({ user }: { user: UserProfile }) {
  const { signOut } = useSession();
  const [leaving, setLeaving] = useState(false);
  const firstName = user.name?.split(" ")[0];

  return (
    <div className="screen">
      <header className="topbar">
        <span className="topbar__title">{identity.shortName}</span>
        <button
          type="button"
          className="button button--ghost"
          disabled={leaving}
          onClick={() => {
            setLeaving(true);
            void signOut();
          }}
        >
          {t("home.signOut")}
        </button>
      </header>

      <main className="home">
        <section className="card profile">
          {user.avatarUrl ? (
            <img className="avatar" src={user.avatarUrl} alt="" referrerPolicy="no-referrer" width={56} height={56} />
          ) : (
            <span className="avatar avatar--initials" aria-hidden="true">
              {initials(user)}
            </span>
          )}
          <div>
            <h1 className="profile__greeting">
              {firstName ? t("home.greeting", { name: firstName }) : t("home.greetingNoName")}
            </h1>
            {user.email && <p className="profile__email">{user.email}</p>}
          </div>
        </section>
        <p className="home__intro">{t("home.intro")}</p>
        {user.isOwner && <OwnerPanel />}
      </main>
    </div>
  );
}
