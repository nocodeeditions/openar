// Publication dans un espace okto.it (export/okto.ts) : la clé d'API dans Réglages › Publication, et la section
// « Dans votre espace okto.it » de la fenêtre Publier (une appli par projet, son lien et son QR code).

import { CloudUpload, KeyRound, Settings2 } from "lucide-react";
import { useEffect, useState } from "react";
import { isOktoKey, loadOktoKey, megabytes, oktoSpace, publishToOkto, saveOktoKey } from "../export/okto.ts";
import { prepareTargets } from "./prepare.ts";
import { LinkTools } from "./LinkTools.tsx";
import { type Editor, useEditor } from "./state.ts";
import { Field } from "./ui.tsx";

/** Clé d'API okto.it de ce poste, relue quand elle change (dans cette fenêtre ou une autre). */
export function useOktoKey(): string {
  const [key, setKey] = useState(loadOktoKey);
  useEffect(() => {
    const on = () => setKey(loadOktoKey());
    window.addEventListener("ar-okto", on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener("ar-okto", on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return key;
}

type Check = { kind: "idle" } | { kind: "busy" } | { kind: "done"; msg: string } | { kind: "error"; msg: string };

/** Réglages › Publication : clé d'API okto.it, vérifiée et enregistrée sur ce poste. */
export function OktoKeySettings() {
  const saved = useOktoKey();
  const [key, setKey] = useState(saved);
  const [check, setCheck] = useState<Check>({ kind: "idle" });

  const verify = async () => {
    setCheck({ kind: "busy" });
    try {
      const s = await oktoSpace(key);
      saveOktoKey(key);
      const n = s.apps.length;
      setCheck({ kind: "done", msg: `Clé enregistrée : espace « ${s.space.name} »${n ? `, ${n} projet${n > 1 ? "s" : ""} déjà publié${n > 1 ? "s" : ""} depuis AR` : ""}.` });
    } catch (e) {
      setCheck({ kind: "error", msg: e instanceof Error ? e.message : String(e) });
    }
  };

  return (
    <section className="okto-settings stack">
      <h3 className="section-title">Espace okto.it</h3>
      <p className="muted small">
        Pour publier chaque projet dans votre espace okto.it, en appli à son propre lien : créez une clé dans okto.it › Mon espace › Clés d'API, avec le service « app » coché, puis collez-la ici. Elle reste sur ce poste.
      </p>
      <Field label="Clé d'API okto.it">
        <input
          className="input"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={key}
          placeholder="okto_key_…"
          onChange={(e) => {
            setKey(e.target.value.trim());
            setCheck({ kind: "idle" });
          }}
        />
      </Field>
      <div className="row row--wrap">
        <button type="button" className="btn btn--ghost" disabled={!isOktoKey(key) || check.kind === "busy"} onClick={() => void verify()}>
          <KeyRound size={16} /> Vérifier et enregistrer
        </button>
        {saved ? (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              saveOktoKey("");
              setKey("");
              setCheck({ kind: "idle" });
            }}
          >
            Oublier la clé
          </button>
        ) : null}
      </div>
      {key && !isOktoKey(key) ? <p className="warn small">Une clé okto.it commence par okto_key_.</p> : null}
      {check.kind === "busy" ? <p className="status status--info">Vérification auprès d'okto.it…</p> : null}
      {check.kind === "done" || check.kind === "error" ? <p className={`status status--${check.kind}`}>{check.msg}</p> : null}
    </section>
  );
}

/** Fenêtre Publier : publication dans l'espace okto.it de la clé (une appli par projet). */
export function OktoPublishSection({ ed, busy, setBusy, onSettings }: { ed: Editor; busy: string | null; setBusy: (msg: string | null) => void; onSettings: () => void }) {
  const key = useOktoKey();
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ msg: string; warnings: string[] } | null>(null);
  // Étapes affichées dans cette section, pas en haut de la fenêtre (busy de PublishDialog, partagé avec la cible S3/FTP,
  // ne sert ici qu'à désactiver les autres boutons pendant l'envoi).
  const [step, setStep] = useState("");
  const [sent, setSent] = useState<{ sent: number; total: number } | null>(null);
  const okto = useEditor(ed).project.publish.okto;

  const publish = async () => {
    setError("");
    setDone(null);
    setSent(null);
    setStep("Préparation…");
    setBusy("");
    try {
      await prepareTargets(ed, setStep);
      const p = ed.get().project;
      const r = await publishToOkto({
        key,
        project: p,
        store: ed.store,
        assetUrl: ed.assetUrl,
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
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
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
      {key ? (
        <>
          {okto?.published_at ? <p className="status status--done small">Publié{when ? ` · dernière version le ${when}` : ""}.</p> : null}
          {okto && !okto.published_at ? <p className="status status--info small">Appli créée dans votre espace, pas encore de version en ligne : relancez l'envoi.</p> : null}
          <div className="row row--wrap">
            <button type="button" className="btn btn--primary" disabled={busy !== null} onClick={() => void publish()}>
              <CloudUpload size={18} /> {okto ? "Mettre à jour sur okto.it" : "Publier sur okto.it"}
            </button>
          </div>
        </>
      ) : (
        <div className="target-summary">
          <span className="muted small">Ajoutez d'abord votre clé d'API okto.it.</span>
          <button type="button" className="btn btn--ghost btn--small" onClick={onSettings}>
            <Settings2 size={16} /> Réglages
          </button>
        </div>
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
