// Plugin intégré okto.it (src/plugins/builtin.ts), chargé seulement s'il est activé (targetPlugins.tsx) :
// - Réglages › Publication : compte okto.it connecté, espaces ouverts à AR, déconnexion ;
// - fenêtre Publier : « Dans votre espace okto.it » (connexion, choix de l'espace à la première publication, envoi avec
//   avancement, lien et QR code de l'appli).

import { CloudUpload, LogIn, LogOut } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { type OktoLogin, OktoAuthError, OKTO_SESSION_EVENT, oktoLogin, oktoLogout, type OktoSession, loadOktoSession } from "../export/okto-auth.ts";
import { megabytes, type OktoAccount, oktoAccount, publishToOkto, spaceOfApp } from "../export/okto.ts";
import { prepareTargets } from "./prepare.ts";
import { LinkTools } from "./LinkTools.tsx";
import { useEditor } from "./state.ts";
import type { TargetSectionProps } from "./targetPlugins.tsx";

/** Connexion okto.it de ce poste, relue quand elle change (dans cette fenêtre ou une autre). */
function useOktoSession(): OktoSession | null {
  const [s, setS] = useState(loadOktoSession);
  useEffect(() => {
    const on = () => setS(loadOktoSession());
    window.addEventListener(OKTO_SESSION_EVENT, on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener(OKTO_SESSION_EVENT, on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return s;
}

type Loaded = { kind: "loading" } | { kind: "ok"; account: OktoAccount } | { kind: "error"; msg: string };

/** Compte et espaces, chargés à l'ouverture (connecté seulement) ; `reload` après une publication. */
function useOktoAccount(connected: boolean): [Loaded, () => void] {
  const [state, setState] = useState<Loaded>({ kind: "loading" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!connected) return;
    let alive = true;
    oktoAccount()
      .then((account) => {
        if (alive) setState({ kind: "ok", account });
      })
      .catch((e: unknown) => {
        if (alive) setState({ kind: "error", msg: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      alive = false;
    };
  }, [connected, tick]);
  const reload = useCallback(() => {
    setState({ kind: "loading" });
    setTick((t) => t + 1);
  }, []);
  return [state, reload];
}

/** Bouton « Se connecter avec okto.it » : ouvre la fenêtre de connexion, attend son retour, annulable. */
function OktoLoginButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const login = useRef<OktoLogin | null>(null);
  useEffect(() => () => login.current?.cancel(), []);

  const start = () => {
    setError("");
    setPending(true);
    const l = oktoLogin();
    login.current = l;
    l.done
      .catch((e: unknown) => {
        if (login.current === l) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (login.current === l) {
          login.current = null;
          setPending(false);
        }
      });
  };

  return (
    <div className="stack">
      <div className="row row--wrap">
        <button type="button" className="btn btn--primary" disabled={pending} onClick={start}>
          <LogIn size={18} /> Se connecter avec okto.it
        </button>
        {pending ? (
          <button type="button" className="btn btn--ghost" onClick={() => login.current?.cancel()}>
            Annuler
          </button>
        ) : null}
      </div>
      {pending ? (
        <p className="status status--info small" role="status" aria-live="polite">
          Connexion en cours dans la fenêtre okto.it…
        </p>
      ) : null}
      {error && error !== "Connexion annulée." ? <p className="status status--error">{error}</p> : null}
    </div>
  );
}

const spaceNames = (a: OktoAccount): string => a.spaces.map((s) => s.name).join(", ");

/** Réglages › Publication : compte okto.it de ce poste. */
export function OktoAccountSettings() {
  const session = useOktoSession();
  const [account] = useOktoAccount(session !== null);
  return (
    <section className="okto-settings stack">
      <h3 className="section-title">Espace okto.it</h3>
      {session ? (
        <>
          <p className="small">
            Connecté à okto.it{session.email ? ` : ${session.email}` : ""}.
            {account.kind === "ok" ? (account.account.spaces.length ? ` Espaces ouverts à AR : ${spaceNames(account.account)}.` : " Aucun espace ouvert à AR : reconnectez-vous et cochez un espace.") : ""}
          </p>
          {account.kind === "error" ? <p className="status status--error">{account.msg}</p> : null}
          <p className="muted small">Pour changer les espaces ou retirer l'accès : app.okto.it › Mon compte › Connexions IA et applis.</p>
          <div className="row row--wrap">
            <button type="button" className="btn btn--ghost" onClick={oktoLogout}>
              <LogOut size={16} /> Se déconnecter
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="muted small">
            Publiez chaque projet dans votre espace okto.it, en appli à son propre lien : connectez-vous avec votre compte okto.it et choisissez les espaces ouverts à AR. AR ne peut rien faire d'autre que publier ses applis.
          </p>
          <OktoLoginButton />
        </>
      )}
    </section>
  );
}

/** Fenêtre Publier : publication dans un espace okto.it (une appli par projet). */
export function OktoPublishSection({ ed, busy, setBusy }: TargetSectionProps) {
  const session = useOktoSession();
  const [account, reload] = useOktoAccount(session !== null);
  const [space, setSpace] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ msg: string; warnings: string[] } | null>(null);
  // Étapes affichées dans cette section, pas en haut de la fenêtre (busy de PublishDialog, partagé avec la cible S3/FTP,
  // ne sert ici qu'à désactiver les autres boutons pendant l'envoi).
  const [step, setStep] = useState("");
  const [sent, setSent] = useState<{ sent: number; total: number } | null>(null);
  const okto = useEditor(ed).project.publish.okto;

  const spaces = account.kind === "ok" ? account.account.spaces : [];
  const home = account.kind === "ok" && okto ? spaceOfApp(account.account, okto.app) : null;
  // Espace à choisir : première publication (ou appli plus accessible) et plusieurs espaces ouverts.
  const mustPick = account.kind === "ok" && !home && spaces.length > 1;
  const chosen = spaces.some((s) => s.id === space) ? space : "";

  const publish = async () => {
    setError("");
    setDone(null);
    setSent(null);
    setStep("Préparation…");
    setBusy("");
    try {
      await prepareTargets(ed, setStep);
      const r = await publishToOkto({
        project: ed.get().project,
        store: ed.store,
        assetUrl: ed.assetUrl,
        space: chosen || undefined,
        onStep: setStep,
        onProgress: (n, total) => setSent({ sent: n, total }),
        onCreated: async (created) => {
          ed.update((draft) => {
            draft.publish.okto = created;
          });
          await ed.saveNow();
        },
      });
      ed.update((draft) => {
        draft.publish.okto = r.okto;
      });
      await ed.saveNow();
      const what = !r.active ? "Version enregistrée, mais pas mise en ligne : une version plus récente l'est déjà" : r.created ? "Appli créée et en ligne" : "Nouvelle version en ligne";
      setDone({ msg: `${what} (${r.files} fichiers, ${megabytes(r.bytes)}).`, warnings: r.warnings });
      reload();
    } catch (e) {
      // Connexion expirée ou retirée : la section revient au bouton de connexion, avec le message.
      setError(e instanceof OktoAuthError ? e.message : e instanceof Error ? e.message : String(e));
    } finally {
      setStep("");
      setSent(null);
      setBusy(null);
    }
  };
  const pct = sent && sent.total > 0 ? Math.min(100, Math.round((sent.sent / sent.total) * 100)) : null;

  const when = okto?.published_at ? new Date(okto.published_at).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "";
  return (
    <section className="okto-publish stack">
      <h3 className="section-title">Dans votre espace okto.it</h3>
      <p className="muted small">Le projet devient une appli de votre espace, à son propre lien, avec ses versions. 50 Mo au plus.</p>
      {!session ? (
        <OktoLoginButton />
      ) : (
        <>
          {okto?.published_at ? (
            <p className="status status--done small">
              Publié{home ? ` dans « ${home.name} »` : ""}
              {when ? ` · dernière version le ${when}` : ""}.
            </p>
          ) : null}
          {okto && !okto.published_at ? <p className="status status--info small">Appli créée dans votre espace, pas encore de version en ligne : relancez l'envoi.</p> : null}
          {account.kind === "loading" ? <p className="muted small">Lecture de votre compte okto.it…</p> : null}
          {account.kind === "error" ? <p className="status status--error">{account.msg}</p> : null}
          {account.kind === "ok" && spaces.length === 0 ? <p className="status warn small">Aucun espace ouvert à AR : déconnectez-vous dans Réglages › Publication, puis reconnectez-vous en cochant un espace.</p> : null}
          {mustPick ? (
            <fieldset className="okto-spaces">
              <legend className="small">Espace où publier ce projet</legend>
              {spaces.map((s) => (
                <label key={s.id} className="okto-spaces__choice">
                  <input type="radio" name="okto-space" value={s.id} checked={chosen === s.id} onChange={() => setSpace(s.id)} />
                  <span>{s.name}</span>
                </label>
              ))}
            </fieldset>
          ) : null}
          <div className="row row--wrap">
            <button type="button" className="btn btn--primary" disabled={busy !== null || account.kind !== "ok" || spaces.length === 0 || (mustPick && !chosen)} onClick={() => void publish()}>
              <CloudUpload size={18} /> {home ? "Mettre à jour sur okto.it" : "Publier sur okto.it"}
            </button>
          </div>
        </>
      )}
      {step ? (
        <div className="okto-progress" role="status" aria-live="polite">
          <p className="status status--info">
            {step}
            {pct !== null && pct < 100 ? ` ${pct} %` : ""}
          </p>
          {sent ? <progress max={sent.total} value={sent.sent} aria-label="Envoi de l'archive" /> : null}
        </div>
      ) : null}
      {error ? <p className="status status--error">{error}</p> : null}
      {done ? (
        <>
          <p className="status status--done">{done.msg}</p>
          {done.warnings.map((w) => (
            <p key={w} className="status warn small">
              {w}
            </p>
          ))}
        </>
      ) : null}
      {okto?.published_at ? <LinkTools url={okto.url} label="de l'appli okto.it" file="qrcode-okto.svg" /> : null}
    </section>
  );
}
