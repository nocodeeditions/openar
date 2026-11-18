// « Publier » : met le projet en ligne sur le serveur de l'appli, sans date d'expiration. La page de scan le reconnaît
// (scènes ancrées sur une image) et le liste dans « World » (scène posée au sol ou au mur). Republier met à jour le
// même projet en ligne ; dépublier le retire. La page de scan a un seul lien (et QR code) pour tous les projets ; un
// lien direct vers le projet existe en option.
// Seuls scene.json, scene.usdz, l'aperçu et assets/ partent : le lecteur est celui du serveur.

import { CloudUpload, Copy, EyeOff, Link2, QrCode, ScanLine } from "lucide-react";
import QRCode from "qrcode";
import { useState } from "react";
import { buildExport, exportZip } from "../export/webar.ts";
import { mb } from "./media-import.ts";
import { type Editor, useEditor } from "./state.ts";
import { Confirm, Field, Modal } from "./ui.tsx";

// Même clé que « Tester sur mon téléphone » (AR_TEST_KEY sur le serveur).
const KEY_STORE = "ar:test-key";

function readKey(): string {
  try {
    return localStorage.getItem(KEY_STORE) ?? "";
  } catch {
    return "";
  }
}
function saveKey(k: string): void {
  try {
    localStorage.setItem(KEY_STORE, k);
  } catch {
    // stockage indisponible (navigation privée) : la clé sera redemandée
  }
}

interface Result {
  images: number;
  world: boolean;
  warnings: string[];
}

/** Lien à ouvrir, copier, ou montrer en QR code. */
function LinkTools({ url, label }: { url: string; label: string }) {
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);

  const toggleQr = async () => {
    if (qr) return setQr("");
    setQr(await QRCode.toDataURL(url, { margin: 1, width: 320 }));
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <div className="file-row">
        <a className="file-row__name test-ready__link" href={url} target="_blank" rel="noreferrer">
          {url}
        </a>
        <button type="button" className="icon-btn" aria-label={`Copier le lien ${label}`} title={copied ? "Copié" : "Copier le lien"} onClick={() => void copy()}>
          <Copy size={16} />
        </button>
        <button type="button" className="icon-btn" aria-pressed={qr !== ""} aria-label={`QR code ${label}`} title="QR code" onClick={() => void toggleQr()}>
          <QrCode size={16} />
        </button>
      </div>
      {qr ? <img className="publish-link__qr" src={qr} alt={`QR code vers ${url}`} width={180} height={180} /> : null}
    </>
  );
}

export function PublishDialog({ ed, open, onClose, snapshot }: { ed: Editor; open: boolean; onClose: () => void; snapshot: () => Promise<Blob | null> }) {
  const st = useEditor(ed);
  const pub = st.project.publish;
  const id = pub.server_id;
  const [key, setKey] = useState(readKey);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [askUnpublish, setAskUnpublish] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const link = id ? new URL(`p/${id}/`, document.baseURI).href : "";
  const scanLink = new URL("scan/", document.baseURI).href;

  const call = (method: string, path: string, body?: Blob) =>
    fetch(new URL(path, document.baseURI), {
      method,
      headers: body ? { authorization: `Bearer ${key.trim()}`, "content-type": "application/zip" } : { authorization: `Bearer ${key.trim()}` },
      body,
    });

  const errorOf = async (res: Response): Promise<string> => {
    if (res.status === 405) return "La publication n'est pas disponible sur cette version de l'appli (sans serveur).";
    const b: unknown = await res.json().catch(() => null);
    const e: unknown = typeof b === "object" && b !== null ? Reflect.get(b, "error") : null;
    return typeof e === "string" ? e : `Refusé par le serveur (${res.status}).`;
  };

  const setPublished = (sid: string | null, at = "") =>
    ed.update((p) => {
      if (sid) {
        p.publish.server_id = sid;
        p.publish.published_at = at;
      } else {
        delete p.publish.server_id;
        delete p.publish.published_at;
      }
    });

  const publish = async () => {
    setError("");
    setResult(null);
    try {
      if (!navigator.onLine) throw new Error("Pas de connexion : la publication demande Internet.");
      await ed.saveNow();
      for (const a of ed.pendingTargets()) {
        await ed.prepareTarget(a.id, (pc) => setBusy(`Préparation du suivi de l'image « ${a.name} » : ${Math.round(pc)} %`));
      }
      await ed.saveNow();
      const { files } = await buildExport(ed.get().project, ed.store, { assetUrl: ed.assetUrl, quickLook: true, onStep: setBusy });
      const keep = files.filter((f) => f.path === "scene.json" || f.path === "scene.usdz" || f.path.startsWith("assets/"));
      const thumb = await snapshot();
      if (thumb) keep.push({ path: "thumb.jpg", data: thumb });
      const zip = await exportZip(keep);
      setBusy(`Envoi (${mb(zip.size)})…`);
      const current = ed.get().project.publish.server_id;
      let res = await call("POST", current ? `api/projects/${current}` : "api/projects", zip);
      // Dépublié entre-temps (depuis un autre ordinateur) : on le republie comme un nouveau projet.
      if (res.status === 404 && current) res = await call("POST", "api/projects", zip);
      if (!res.ok) throw new Error(await errorOf(res));
      const body: unknown = await res.json();
      const field = (k: string): unknown => (typeof body === "object" && body !== null ? Reflect.get(body, k) : undefined);
      const sid = field("id");
      const at = field("updatedAt");
      if (typeof sid !== "string") throw new Error("Réponse inattendue du serveur.");
      const w = field("warnings");
      saveKey(key.trim());
      setPublished(sid, typeof at === "string" ? at : new Date().toISOString());
      setResult({
        images: typeof field("images") === "number" ? Number(field("images")) : 0,
        world: field("world") === true,
        warnings: Array.isArray(w) ? w.filter((x: unknown): x is string => typeof x === "string") : [],
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const unpublish = async () => {
    setAskUnpublish(false);
    setError("");
    setResult(null);
    const sid = ed.get().project.publish.server_id;
    if (!sid) return;
    setBusy("Retrait du serveur…");
    try {
      const res = await call("DELETE", `api/projects/${sid}`);
      if (!res.ok && res.status !== 404) throw new Error(await errorOf(res));
      setPublished(null);
      setShowLink(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const when = pub.published_at ? new Date(pub.published_at).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "";
  return (
    <Modal open={open} onClose={onClose} title="Publier">
      <p className="muted">
        Le projet est mis en ligne sur le serveur de l'appli. La page de scan le reconnaît : ses scènes ancrées sur une image apparaissent quand on vise l'image, et le projet figure dans la liste « World » s'il a une scène posée au sol ou au mur.
      </p>
      <p className={`status status--${id ? "done" : "info"}`}>{id ? `Publié${when ? ` · dernière mise à jour le ${when}` : ""}. Les modifications faites depuis ne sont en ligne qu'après « Mettre à jour ».` : "Pas encore publié."}</p>
      <Field label="Clé de publication" hint="La même que pour les tests ; gardée sur cet ordinateur.">
        <input className="input" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
      </Field>
      <div className="row row--wrap">
        <button type="button" className="btn btn--primary" disabled={busy !== null || !key.trim()} onClick={() => void publish()}>
          <CloudUpload size={18} /> {id ? "Mettre à jour" : "Publier"}
        </button>
        {id ? (
          <button type="button" className="btn btn--danger-ghost" disabled={busy !== null || !key.trim()} onClick={() => setAskUnpublish(true)}>
            <EyeOff size={18} /> Dépublier
          </button>
        ) : null}
      </div>
      {busy ? <p className="status status--info">{busy}</p> : null}
      {error ? <p className="status status--error">{error}</p> : null}
      {result ? (
        <div className="stack">
          <p className="status status--done">
            En ligne. {result.images ? `${result.images} image(s) repère(s) reconnue(s) par la page de scan` : "Aucune scène ancrée sur une image"}
            {result.world ? " ; visible dans la liste « World »." : "."}
          </p>
          {result.warnings.map((w) => (
            <p key={w} className="status warn small">
              {w}
            </p>
          ))}
        </div>
      ) : null}
      <div className="publish-link stack">
        <p className="small">
          <ScanLine size={14} /> Page de scan : un seul lien et un seul QR code pour tous les projets publiés.
        </p>
        <LinkTools url={scanLink} label="de la page de scan" />
      </div>
      {id ? (
        <div className="publish-link">
          <button type="button" className="fold__head small" aria-expanded={showLink} onClick={() => setShowLink(!showLink)}>
            <Link2 size={14} /> Lien direct vers ce projet (option)
          </button>
          {showLink ? (
            <div className="stack">
              <p className="muted small">Pour partager ce projet seul, sans passer par la page de scan.</p>
              <LinkTools url={link} label="de ce projet" />
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Fermer
        </button>
      </div>
      <Confirm
        open={askUnpublish}
        title={`Dépublier « ${st.project.name} » ?`}
        message="Il est retiré du serveur et de la page de scan. Le projet reste dans l'éditeur : vous pourrez le republier (avec un nouveau lien direct)."
        confirmLabel="Dépublier"
        danger
        onCancel={() => setAskUnpublish(false)}
        onConfirm={() => void unpublish()}
      />
    </Modal>
  );
}
