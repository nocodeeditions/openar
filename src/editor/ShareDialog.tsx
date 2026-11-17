// Fenêtre « Partager en WebAR » : export en dossier ou en .zip, adresse publique et QR code.

import { Download, FolderDown, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { buildExport, download, exportZip, slug, writeExportToDir } from "../export/webar.ts";
import { canUseFolders } from "../storage/store.ts";
import { LIMITS, mb } from "./media-import.ts";
import { type Editor, useEditor } from "./state.ts";
import { Field, Modal, TextInput, Toggle } from "./ui.tsx";

type Status = { kind: "idle" } | { kind: "busy"; msg: string } | { kind: "done"; msg: string } | { kind: "error"; msg: string };

export function ShareDialog({ ed, open, onClose }: { ed: Editor; open: boolean; onClose: () => void }) {
  const st = useEditor(ed);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [qr, setQr] = useState("");
  const [quickLook, setQuickLook] = useState(true);
  const base = st.project.publish.base_url.trim();
  const validBase = /^https:\/\/[^\s]+$/.test(base);

  useEffect(() => {
    let live = true;
    const url = validBase ? base : "";
    const make = url ? QRCode.toDataURL(url, { margin: 1, width: 320 }) : Promise.resolve("");
    make.then((d) => live && setQr(d)).catch(() => live && setQr(""));
    return () => {
      live = false;
    };
  }, [base, validBase]);

  const run = async (target: "project" | "pick" | "zip") => {
    try {
      await ed.saveNow();
      for (const a of ed.pendingTargets()) {
        await ed.prepareTarget(a.id, (pc) => setStatus({ kind: "busy", msg: `Préparation du suivi de l'image « ${a.name} » : ${Math.round(pc)} %` }));
      }
      await ed.saveNow();
      setStatus({ kind: "busy", msg: "Préparation des fichiers…" });
      const { files, missing } = await buildExport(ed.get().project, ed.store, {
        assetUrl: ed.assetUrl,
        quickLook,
        onStep: (msg) => setStatus({ kind: "busy", msg }),
      });
      const total = files.reduce((n, f) => n + f.data.size, 0);
      const heavy = total > LIMITS.exportBytes ? ` Attention : ${mb(total)} à télécharger pour le visiteur (conseillé : 30 Mo au plus).` : ` Poids total : ${mb(total)}.`;
      const warn = heavy + (missing.length ? ` Fichiers manquants : ${missing.join(", ")}.` : "");
      if (target === "zip") {
        download(await exportZip(files), `${slug(st.project.name)}-webar.zip`);
        setStatus({ kind: "done", msg: `Archive téléchargée (${files.length} fichiers). Décompressez-la sur votre hébergement.${warn}` });
        return;
      }
      let dir: FileSystemDirectoryHandle | null;
      if (target === "project") dir = await ed.store.exportDir();
      else {
        try {
          dir = await window.showDirectoryPicker({ id: "ar-export", mode: "readwrite" });
        } catch {
          setStatus({ kind: "idle" });
          return;
        }
      }
      if (!dir) throw new Error("Aucun dossier d'export disponible.");
      setStatus({ kind: "busy", msg: `Écriture de ${files.length} fichiers…` });
      await writeExportToDir(dir, files);
      setStatus({ kind: "done", msg: `${files.length} fichiers écrits dans « ${dir.name} ». Copiez ce dossier sur votre hébergement.${warn}` });
    } catch (e) {
      setStatus({ kind: "error", msg: e instanceof Error ? e.message : String(e) });
    }
  };

  const busy = status.kind === "busy";
  return (
    <Modal open={open} onClose={onClose} title="Partager en WebAR" wide>
      <p className="muted">
        L'export est un dossier autonome (page, lecteur, scène et médias) à déposer sur votre propre hébergement, en <strong>HTTPS</strong> (obligatoire pour la caméra). Les visiteurs l'ouvrent dans leur navigateur, sans application.
      </p>
      <div className="share">
        <div className="share__main">
          <Field label="Adresse publique de l'expérience" hint="Là où le dossier sera servi, par exemple https://mon-site.fr/ar/mon-projet/">
            <TextInput value={st.project.publish.base_url} placeholder="https://" onChange={(v) => ed.update((p) => void (p.publish.base_url = v.trim()))} />
          </Field>
          {base && !validBase ? <p className="warn small">L'adresse doit commencer par https://</p> : null}
          <Toggle label="Inclure la version iPhone en AR native (Quick Look, sans les comportements)" checked={quickLook} onChange={setQuickLook} />
          <div className="stack">
            {ed.store.kind === "folder" ? (
              <button type="button" className="btn btn--primary" disabled={busy} onClick={() => void run("project")}>
                <FolderDown size={18} /> Exporter dans le dossier du projet (webar/)
              </button>
            ) : null}
            {canUseFolders ? (
              <button type="button" className={`btn ${ed.store.kind === "folder" ? "btn--ghost" : "btn--primary"}`} disabled={busy} onClick={() => void run("pick")}>
                <FolderDown size={18} /> Exporter dans un dossier…
              </button>
            ) : null}
            <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => void run("zip")}>
              <Download size={18} /> Télécharger en .zip
            </button>
          </div>
          {status.kind !== "idle" ? <p className={`status status--${status.kind}`}>{status.msg}</p> : null}
        </div>
        <div className="share__qr">
          {qr ? (
            <>
              <img src={qr} alt={`QR code vers ${base}`} width={160} height={160} />
              <a className="small" href={base} target="_blank" rel="noreferrer">
                Ouvrir l'adresse
              </a>
              <p className="muted small">Le QR code est aussi ajouté à l'export (qrcode.png).</p>
            </>
          ) : (
            <div className="share__qr-empty">
              <QrCode size={48} />
              <p className="muted small">Renseignez l'adresse publique pour obtenir le QR code.</p>
            </div>
          )}
        </div>
      </div>
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Fermer
        </button>
      </div>
    </Modal>
  );
}
