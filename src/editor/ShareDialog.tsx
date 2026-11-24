// Fenêtre « Exporter » : une copie du projet (fichier .ar et médias) à envoyer ou à garder, téléchargée en .zip ou
// enregistrée dans un dossier choisi. Elle s'ouvre ensuite avec « Ouvrir un dossier ». Pour mettre en ligne : Publier.

import { Download, FolderDown } from "lucide-react";
import { useState } from "react";
import { buildProjectCopy, copyFolderName } from "../export/project-copy.ts";
import { download, exportZip, writeExportToDir } from "../export/webar.ts";
import { canUseFolders } from "../storage/store.ts";
import { fileSize } from "./media-import.ts";
import type { Editor } from "./state.ts";
import { Modal } from "./ui.tsx";

type Status = { kind: "idle" } | { kind: "busy"; msg: string } | { kind: "done"; msg: string } | { kind: "error"; msg: string };

export function ShareDialog({ ed, open, onClose }: { ed: Editor; open: boolean; onClose: () => void }) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const run = async (target: "zip" | "pick") => {
    try {
      let parent: FileSystemDirectoryHandle | null = null;
      if (target === "pick") {
        try {
          parent = await window.showDirectoryPicker({ id: "ar-export", mode: "readwrite" });
        } catch {
          return; // annulé
        }
      }
      setStatus({ kind: "busy", msg: "Préparation de la copie…" });
      await ed.saveNow();
      const project = ed.get().project;
      const name = copyFolderName(project);
      const { files, missing } = await buildProjectCopy(project, ed.store);
      const total = files.reduce((n, f) => n + f.data.size, 0);
      const warn = ` Poids : ${fileSize(total)}.` + (missing.length ? ` Fichiers introuvables, non copiés : ${missing.join(", ")}.` : "");
      if (parent) {
        let exists = true;
        try {
          await parent.getDirectoryHandle(name);
        } catch {
          exists = false;
        }
        if (exists) throw new Error(`Le dossier « ${parent.name} » contient déjà un dossier « ${name} » : choisissez un autre endroit, ou renommez ou déplacez ce dossier.`);
        setStatus({ kind: "busy", msg: `Copie de ${files.length} fichiers…` });
        await writeExportToDir(await parent.getDirectoryHandle(name, { create: true }), files);
        setStatus({ kind: "done", msg: `Projet enregistré dans « ${parent.name}/${name} ».${warn}` });
        return;
      }
      setStatus({ kind: "busy", msg: "Compression…" });
      download(await exportZip(files.map((f) => ({ path: `${name}/${f.path}`, data: f.data }))), `${name}.zip`);
      setStatus({ kind: "done", msg: `« ${name}.zip » téléchargé.${warn}` });
    } catch (e) {
      setStatus({ kind: "error", msg: e instanceof Error ? e.message : String(e) });
    }
  };

  const busy = status.kind === "busy";
  return (
    <Modal open={open} onClose={onClose} title="Exporter">
      <p className="muted">
        Une copie du projet (le fichier .ar et ses médias) à envoyer ou à garder. Pour la rouvrir : décompressez le .zip, puis <strong>Ouvrir un dossier</strong> sur l'accueil.
      </p>
      <div className="stack">
        <button type="button" className="btn btn--primary" disabled={busy} onClick={() => void run("zip")}>
          <Download size={18} /> Télécharger en .zip
        </button>
        {canUseFolders ? (
          <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => void run("pick")}>
            <FolderDown size={18} /> Enregistrer dans un dossier…
          </button>
        ) : null}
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
