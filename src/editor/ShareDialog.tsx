// Fenêtre « Exporter » : une copie complète du projet en dossier WebAR (page, lecteur, scène et médias), écrite dans le
// dossier du projet (webar/), dans un autre dossier, ou téléchargée en .zip. Pour mettre en ligne : Publier.

import { Download, FolderDown } from "lucide-react";
import { useState } from "react";
import { buildExport, download, exportZip, slug, writeExportToDir } from "../export/webar.ts";
import { canUseFolders } from "../storage/store.ts";
import { mb } from "./media-import.ts";
import { prepareTargets } from "./prepare.ts";
import { type Editor, useEditor } from "./state.ts";
import { Modal, Toggle } from "./ui.tsx";

type Status = { kind: "idle" } | { kind: "busy"; msg: string } | { kind: "done"; msg: string } | { kind: "error"; msg: string };

export function ShareDialog({ ed, open, onClose }: { ed: Editor; open: boolean; onClose: () => void }) {
  const st = useEditor(ed);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [quickLook, setQuickLook] = useState(true);

  const run = async (target: "project" | "pick" | "zip") => {
    try {
      await prepareTargets(ed, (msg) => setStatus({ kind: "busy", msg }));
      setStatus({ kind: "busy", msg: "Préparation des fichiers…" });
      const { files, missing } = await buildExport(ed.get().project, ed.store, {
        assetUrl: ed.assetUrl,
        quickLook,
        onStep: (msg) => setStatus({ kind: "busy", msg }),
      });
      const total = files.reduce((n, f) => n + f.data.size, 0);
      const warn = ` Poids total : ${mb(total)}.` + (missing.length ? ` Fichiers manquants : ${missing.join(", ")}.` : "");
      if (target === "zip") {
        download(await exportZip(files), `${slug(st.project.name)}-webar.zip`);
        setStatus({ kind: "done", msg: `Archive téléchargée (${files.length} fichiers).${warn}` });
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
      setStatus({ kind: "done", msg: `${files.length} fichiers écrits dans « ${dir.name} ».${warn}` });
    } catch (e) {
      setStatus({ kind: "error", msg: e instanceof Error ? e.message : String(e) });
    }
  };

  const busy = status.kind === "busy";
  return (
    <Modal open={open} onClose={onClose} title="Exporter">
      <p className="muted">
        Une copie complète du projet en dossier WebAR (la page, le lecteur, la scène et vos médias), pour l'archiver ou le transmettre. Pour mettre l'expérience en ligne, utilisez <strong>Publier</strong>.
      </p>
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
      {status.kind !== "idle" ? (
        <p className={`status status--${status.kind}`} role="status" aria-live="polite">
          {status.msg}
        </p>
      ) : null}
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Fermer
        </button>
      </div>
    </Modal>
  );
}
