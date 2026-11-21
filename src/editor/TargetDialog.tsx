// Fenêtre « Réglages » (bloc de l'accueil, bouton « Réglages » de Tester et Publier), en trois onglets :
// - Publication : la cible où partent les projets publiés (bucket S3, comme le Garage de NoCode, ou serveur FTP), avec
//   un essai de connexion. Réglée dans l'appli et gardée sur ce poste seulement, jamais sur le serveur
//   (voir export/target.ts) ;
// - Templates : l'habillage de l'appli (Standard, Sonar, AiR). L'accès à chacun sera décidé plus tard ;
// - Plugins : la place des extensions, pour le logiciel open source (rien à installer pour l'instant).

import { Check as CheckIcon, Cloud, Palette, Puzzle, Server, Settings2, Upload } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { checkTarget, loadTarget, publicBase, saveTarget, targetLabel, targetProblem, type TargetSettings } from "../export/target.ts";
import { TEMPLATE, TEMPLATE_LOCKED, switchTemplate, type TemplateId } from "../theme.ts";
import { Field, Modal, Segmented, Toggle } from "./ui.tsx";

/** Réglages de publication, relus quand ils changent (dans cette fenêtre ou une autre). */
export function useTarget(): TargetSettings {
  const [t, setT] = useState(loadTarget);
  useEffect(() => {
    const on = () => setT(loadTarget());
    window.addEventListener("ar-target", on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener("ar-target", on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return t;
}

type Check = { kind: "idle" } | { kind: "busy" } | { kind: "done"; msg: string } | { kind: "error"; msg: string };

export type SettingsTab = "publication" | "templates" | "plugins";

const TABS: readonly { value: SettingsTab; label: string; icon: ReactNode }[] = [
  { value: "publication", label: "Publication", icon: <Upload size={16} /> },
  { value: "templates", label: "Templates", icon: <Palette size={16} /> },
  { value: "plugins", label: "Plugins", icon: <Puzzle size={16} /> },
];

/** Templates proposés ; `id` null : pas encore disponible. */
const TEMPLATE_CHOICES: readonly { id: TemplateId | null; name: string; text: string }[] = [
  { id: "ar", name: "Standard", text: "Le thème sombre d'origine de l'appli." },
  { id: "sonar", name: "Sonar", text: "No Code éditions : noir et blanc, angles droits, police Jost." },
  { id: "air", name: "AiR", text: "Pour les étudiants MMI : l'habillage de Sonar, avec les logos AiR, MMI et Interface." },
];

function Text({ label, hint, value, onChange, placeholder, type = "text" }: { label: string; hint?: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: "text" | "password" }) {
  return (
    <Field label={label} hint={hint}>
      <input className="input" type={type} autoComplete="off" spellCheck={false} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

function TemplatesTab() {
  return (
    <>
      <p className="muted">
        L'habillage de l'appli : couleurs, polices, logo de l'accueil et pages publiées. Changer de template recharge l'appli : faites-le depuis l'accueil, projet fermé.
      </p>
      {TEMPLATE_LOCKED ? <p className="status status--info small">Cette adresse impose le template {TEMPLATE.name} : il ne peut pas être changé ici.</p> : null}
      <ul className="template-list">
        {TEMPLATE_CHOICES.map((c) => {
          const current = c.id === TEMPLATE.id;
          return (
            <li key={c.name} className={`template-choice${current ? " is-current" : ""}`}>
              <span className="template-choice__text">
                <strong>{c.name}</strong>
                <span className="muted small">{c.text}</span>
              </span>
              {current ? (
                <span className="template-choice__current">
                  <CheckIcon size={16} /> Utilisé
                </span>
              ) : c.id === null ? (
                <span className="muted small">Bientôt</span>
              ) : (
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  disabled={TEMPLATE_LOCKED}
                  onClick={() => {
                    if (c.id) switchTemplate(c.id);
                  }}
                >
                  Utiliser
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function PluginsTab() {
  return (
    <div className="plugins-empty">
      <Puzzle size={28} />
      <strong>Aucun plugin installé</strong>
      <p className="muted small">
        Le logiciel sera open source : des extensions pourront s'ajouter ici (nouveaux comportements, formats d'import, cibles de publication…).
      </p>
    </div>
  );
}

export function TargetDialog({ open, onClose, tab: initialTab = "publication" }: { open: boolean; onClose: () => void; tab?: SettingsTab }) {
  const [t, setT] = useState(loadTarget);
  const [check, setCheck] = useState<Check>({ kind: "idle" });
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setT(loadTarget());
      setCheck({ kind: "idle" });
      setTab(initialTab);
    }
  }

  const s3 = (patch: Partial<TargetSettings["s3"]>) => setT({ ...t, s3: { ...t.s3, ...patch } });
  const ftp = (patch: Partial<TargetSettings["ftp"]>) => setT({ ...t, ftp: { ...t.ftp, ...patch } });
  const problem = targetProblem(t);

  const test = async () => {
    setCheck({ kind: "busy" });
    try {
      await checkTarget(t);
      saveTarget(t);
      setCheck({ kind: "done", msg: `Connexion réussie (${targetLabel(t)}). Réglages enregistrés.` });
    } catch (e) {
      setCheck({ kind: "error", msg: e instanceof Error ? e.message : String(e) });
    }
  };

  const base = publicBase(t);
  return (
    <Modal open={open} onClose={onClose} title="Réglages" wide>
      <div className="segmented settings-tabs" role="tablist">
        {TABS.map((o) => (
          <button key={o.value} type="button" role="tab" aria-selected={o.value === tab} className={o.value === tab ? "is-on" : ""} onClick={() => setTab(o.value)}>
            {o.icon}
            <span>{o.label}</span>
          </button>
        ))}
      </div>
      {tab === "templates" ? <TemplatesTab /> : null}
      {tab === "plugins" ? <PluginsTab /> : null}
      {tab === "publication" ? (
        <>
          <p className="muted">
            Où partent les projets publiés : la page de scan, le lecteur et chaque projet (sous <code>p/</code>). Ces réglages restent sur ce poste : ils ne sont jamais enregistrés sur le serveur, partagé par tout le monde.
          </p>
          <Segmented
            value={t.kind}
            options={[
              { value: "s3", label: "Bucket S3", icon: <Cloud size={16} /> },
              { value: "ftp", label: "FTP", icon: <Server size={16} /> },
            ]}
            onChange={(kind) => setT({ ...t, kind })}
          />
          {t.kind === "s3" ? (
            <div className="target-grid">
              <Text label="Adresse S3" hint="Garage : l'adresse de l'API S3, par exemple https://s3.garage.exemple.fr" value={t.s3.endpoint} placeholder="https://" onChange={(endpoint) => s3({ endpoint: endpoint.trim() })} />
              <Text label="Région" hint="« garage » pour Garage." value={t.s3.region} onChange={(region) => s3({ region: region.trim() })} />
              <Text label="Bucket" value={t.s3.bucket} onChange={(bucket) => s3({ bucket: bucket.trim() })} />
              <Text label="Dossier dans le bucket" hint="Facultatif, par exemple ar" value={t.s3.prefix} onChange={(prefix) => s3({ prefix: prefix.trim() })} />
              <Text label="Identifiant de clé (Access key ID)" value={t.s3.accessKey} onChange={(accessKey) => s3({ accessKey: accessKey.trim() })} />
              <Text label="Clé secrète" type="password" value={t.s3.secretKey} onChange={(secretKey) => s3({ secretKey: secretKey.trim() })} />
            </div>
          ) : (
            <div className="target-grid">
              <Text label="Serveur FTP" hint="Sans ftp://, par exemple ftp.exemple.fr" value={t.ftp.host} onChange={(host) => ftp({ host: host.trim() })} />
              <Field label="Port">
                <input className="input" inputMode="numeric" value={String(t.ftp.port)} onChange={(e) => ftp({ port: Number(e.target.value.replace(/\D/g, "")) || 21 })} />
              </Field>
              <Text label="Identifiant" value={t.ftp.user} onChange={(user) => ftp({ user: user.trim() })} />
              <Text label="Mot de passe" type="password" value={t.ftp.password} onChange={(password) => ftp({ password })} />
              <Text label="Dossier sur le serveur" hint="Celui que sert le site web, par exemple www/ar" value={t.ftp.dir} onChange={(dir) => ftp({ dir: dir.trim() })} />
              <div className="target-grid__toggle">
                <Toggle label="Connexion chiffrée (FTPS)" checked={t.ftp.secure} onChange={(secure) => ftp({ secure })} />
              </div>
            </div>
          )}
          <Text
            label="Adresse publique"
            hint={t.kind === "s3" ? "Le site web du bucket (ou du dossier), en https : c'est l'adresse de la page de scan. Garage : bucket ouvert en site web." : "L'adresse web de ce dossier, en https : c'est l'adresse de la page de scan."}
            value={t.publicUrl}
            placeholder="https://"
            onChange={(publicUrl) => setT({ ...t, publicUrl: publicUrl.trim() })}
          />
          {t.publicUrl && !base ? <p className="warn small">L'adresse publique doit commencer par https:// (obligatoire pour la caméra).</p> : null}
          <Text label="Clé de l'appli" hint="Donnée par Okto (AR_TEST_KEY) : autorise le serveur de l'appli à relayer les envois. La même que pour les tests." type="password" value={t.key} onChange={(key) => setT({ ...t, key: key.trim() })} />
          <p className="muted small">Les identifiants restent sur ce poste ; ils passent par le serveur de l'appli à chaque envoi, sans y être gardés.</p>
          {problem ? <p className="status status--info small">{problem}</p> : null}
          {check.kind === "busy" ? <p className="status status--info">Connexion à la cible…</p> : null}
          {check.kind === "done" || check.kind === "error" ? <p className={`status status--${check.kind}`}>{check.msg}</p> : null}
        </>
      ) : null}
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Fermer
        </button>
        {tab === "publication" ? (
          <>
            <button type="button" className="btn btn--ghost" disabled={problem !== "" || check.kind === "busy"} onClick={() => void test()}>
              Tester la connexion
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                saveTarget(t);
                onClose();
              }}
            >
              Enregistrer
            </button>
          </>
        ) : null}
      </div>
    </Modal>
  );
}

/** Rappel de la cible dans la fenêtre Publier, avec l'accès aux réglages. */
export function TargetSummary({ t, onSettings }: { t: TargetSettings; onSettings: () => void }) {
  const problem = targetProblem(t);
  return (
    <div className="target-summary">
      <span className={problem ? "warn small" : "muted small"}>{problem ? `Publication à régler : ${problem}` : `Publication : ${targetLabel(t)} → ${publicBase(t)}`}</span>
      <button type="button" className="btn btn--ghost btn--small" onClick={onSettings}>
        <Settings2 size={16} /> Réglages
      </button>
    </div>
  );
}
