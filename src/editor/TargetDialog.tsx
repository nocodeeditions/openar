// « Diffusion » : la cible où partent les projets publiés. Par défaut le bucket NoCode, réglé sur le serveur de l'appli ;
// sinon un autre bucket S3 ou un serveur FTP, réglés ici et gardés sur cet ordinateur (voir export/target.ts).

import { Cloud, Database, Server, Settings2 } from "lucide-react";
import { useEffect, useState } from "react";
import { checkTarget, loadTarget, publicBase, saveTarget, serverInfo, targetLabel, targetProblem, type TargetSettings } from "../export/target.ts";
import { Field, Modal, Segmented, Toggle } from "./ui.tsx";

/** Réglages de diffusion, relus quand ils changent (dans cette fenêtre ou une autre). */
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

function Text({ label, hint, value, onChange, placeholder, type = "text" }: { label: string; hint?: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: "text" | "password" }) {
  return (
    <Field label={label} hint={hint}>
      <input className="input" type={type} autoComplete="off" spellCheck={false} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function TargetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [t, setT] = useState(loadTarget);
  const [check, setCheck] = useState<Check>({ kind: "idle" });
  const [wasOpen, setWasOpen] = useState(open);
  // Bucket NoCode réglé sur le serveur ? (undefined : pas encore demandé)
  const [server, setServer] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!open) return;
    let live = true;
    void serverInfo().then((i) => live && setServer(i.server));
    return () => {
      live = false;
    };
  }, [open]);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setT(loadTarget());
      setCheck({ kind: "idle" });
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
    <Modal open={open} onClose={onClose} title="Diffusion">
      <p className="muted">
        Où partent les projets publiés : la page de scan, le lecteur et chaque projet (sous <code>p/</code>). Le serveur de l'appli ne garde rien ; seuls les liens de test y restent 24 h.
      </p>
      <Segmented
        value={t.kind}
        options={[
          { value: "server", label: "NoCode", icon: <Database size={16} /> },
          { value: "s3", label: "Autre S3", icon: <Cloud size={16} /> },
          { value: "ftp", label: "FTP", icon: <Server size={16} /> },
        ]}
        onChange={(kind) => setT({ ...t, kind })}
      />
      {t.kind === "server" ? (
        <div className="stack">
          <p className={`status status--${server ? "done" : server === null ? "error" : "info"} small`}>
            {server === undefined
              ? "Lecture des réglages du serveur…"
              : server
                ? `Bucket NoCode réglé sur le serveur de l'appli : ${server}.`
                : "Bucket NoCode pas encore réglé : recopiez les variables MINIO_ENDPOINT, MINIO_USE_SSL, MINIO_REGION, MINIO_BUCKET_NAME, MINIO_ACCESS_KEY et MINIO_SECRET_KEY de l'appli punchlines vers l'appli ar, dans okto."}
          </p>
          <p className="muted small">Ses identifiants restent sur le serveur, jamais dans le navigateur. Le bucket est privé : le serveur de l'appli sert ses pages en lecture seule, à l'adresse {publicBase(t)}</p>
        </div>
      ) : t.kind === "s3" ? (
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
      {t.kind === "server" ? null : (
        <Text
          label="Adresse publique"
          hint={t.kind === "s3" ? "Le site web du bucket (ou du dossier), en https : c'est l'adresse de la page de scan." : "L'adresse web de ce dossier, en https : c'est l'adresse de la page de scan."}
          value={t.publicUrl}
          placeholder="https://"
          onChange={(publicUrl) => setT({ ...t, publicUrl: publicUrl.trim() })}
        />
      )}
      {t.kind !== "server" && t.publicUrl && !base ? <p className="warn small">L'adresse publique doit commencer par https:// (obligatoire pour la caméra).</p> : null}
      <Text label="Clé de l'appli" hint="Donnée par Okto (AR_TEST_KEY) : autorise le serveur de l'appli à relayer les envois. La même que pour les tests." type="password" value={t.key} onChange={(key) => setT({ ...t, key: key.trim() })} />
      {t.kind === "server" ? null : <p className="muted small">Les identifiants restent sur cet ordinateur ; ils passent par le serveur de l'appli à chaque envoi, sans y être gardés.</p>}
      {problem ? <p className="status status--info small">{problem}</p> : null}
      {check.kind === "busy" ? <p className="status status--info">Connexion à la cible…</p> : null}
      {check.kind === "done" || check.kind === "error" ? <p className={`status status--${check.kind}`}>{check.msg}</p> : null}
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Fermer
        </button>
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
      </div>
    </Modal>
  );
}

/** Rappel de la cible dans la fenêtre Publier, avec l'accès aux réglages. */
export function TargetSummary({ t, onSettings }: { t: TargetSettings; onSettings: () => void }) {
  const problem = targetProblem(t);
  return (
    <div className="target-summary">
      <span className={problem ? "warn small" : "muted small"}>{problem ? `Diffusion à régler : ${problem}` : `Diffusion : ${targetLabel(t)} → ${publicBase(t)}`}</span>
      <button type="button" className="btn btn--ghost btn--small" onClick={onSettings}>
        <Settings2 size={16} /> Réglages
      </button>
    </div>
  );
}
