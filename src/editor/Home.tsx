// Accueil : projets récents, nouveau projet (dossier local ou navigateur), ouvrir un dossier.

import { FolderOpen, FolderPlus, HardDrive, Info, Monitor, Trash, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import type { Project } from "../core/model.ts";
import {
  canUseBrowserStorage,
  canUseFolders,
  createInBrowser,
  createInFolder,
  deleteRecent,
  listRecents,
  openFolder,
  openRecent,
  type ProjectStore,
  type RecentProject,
} from "../storage/store.ts";
import { Confirm, Field, Modal } from "./ui.tsx";

export function Home({ onOpen }: { onOpen: (store: ProjectStore, project: Project) => void }) {
  const [recents, setRecents] = useState<RecentProject[] | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("Mon expérience AR");
  const [toDelete, setToDelete] = useState<RecentProject | null>(null);
  const [online, setOnline] = useState(navigator.onLine);

  const refresh = () => {
    listRecents()
      .then(setRecents)
      .catch(() => setRecents([]));
  };
  useEffect(refresh, []);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);

  const attempt = async (fn: () => Promise<{ store: ProjectStore; project: Project } | null>) => {
    setError("");
    try {
      const r = await fn();
      if (r) onOpen(r.store, r.project);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      refresh();
    }
  };

  const supported = canUseFolders || canUseBrowserStorage;
  return (
    <div className="home">
      <header className="home__head">
        <span className="home__logo" aria-hidden>
          <img src="./icon.svg" alt="" width={44} height={44} />
        </span>
        <div>
          <h1>AR</h1>
          <p className="muted">Créez des expériences de réalité augmentée et publiez-les sur votre propre hébergement.</p>
        </div>
        {!online ? (
          <span className="pill">
            <WifiOff size={14} /> Hors ligne
          </span>
        ) : null}
      </header>

      {!supported ? <p className="status status--error">Ce navigateur ne permet pas d'enregistrer des projets. Utilisez Chrome, Edge ou Safari récent.</p> : null}
      {!canUseFolders && supported ? (
        <p className="status status--info">
          <Info size={16} /> Ce navigateur garde les projets dans son stockage interne. Pour travailler directement dans un dossier de votre ordinateur (médias locaux), utilisez Chrome ou Edge.
        </p>
      ) : null}
      {error ? <p className="status status--error">{error}</p> : null}

      <div className="home__actions">
        <button type="button" className="card-btn card-btn--primary" disabled={!supported} onClick={() => setCreating(true)}>
          <FolderPlus size={28} />
          <strong>Nouveau projet</strong>
          <span>{canUseFolders ? "Dans un dossier de votre ordinateur" : "Dans ce navigateur"}</span>
        </button>
        {canUseFolders ? (
          <button type="button" className="card-btn" onClick={() => void attempt(openFolder)}>
            <FolderOpen size={28} />
            <strong>Ouvrir un dossier</strong>
            <span>Un projet AR ou Studio AR existant</span>
          </button>
        ) : null}
      </div>

      <h2 className="section-title">Projets récents</h2>
      {recents === null ? <p className="muted">Chargement…</p> : null}
      {recents?.length === 0 ? <p className="muted">Aucun projet pour l'instant.</p> : null}
      <ul className="list list--cards">
        {recents?.map((r) => (
          <li key={r.key} className="list__row">
            <button type="button" className="list__main" onClick={() => void attempt(() => openRecent(r))}>
              <span className="list__icon">{r.kind === "folder" ? <Monitor size={18} /> : <HardDrive size={18} />}</span>
              <span className="list__label">
                {r.name}
                <span className="list__meta">
                  {r.kind === "folder" ? `Dossier « ${typeof r.handle === "string" ? "" : r.handle.name} »` : "Dans ce navigateur"} · {new Date(r.opened).toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </span>
              </span>
            </button>
            <button type="button" className="icon-btn" aria-label={r.kind === "folder" ? "Retirer de la liste" : "Supprimer le projet"} title={r.kind === "folder" ? "Retirer de la liste" : "Supprimer le projet"} onClick={() => setToDelete(r)}>
              <Trash size={16} />
            </button>
          </li>
        ))}
      </ul>

      <Modal open={creating} onClose={() => setCreating(false)} title="Nouveau projet">
        <Field label="Nom du projet">
          <input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <div className="stack">
          {canUseFolders ? (
            <button
              type="button"
              className="btn btn--primary"
              disabled={!name.trim()}
              onClick={() => {
                setCreating(false);
                void attempt(() => createInFolder(name.trim()));
              }}
            >
              <FolderPlus size={18} /> Choisir le dossier du projet…
            </button>
          ) : null}
          {canUseBrowserStorage ? (
            <button
              type="button"
              className={`btn ${canUseFolders ? "btn--ghost" : "btn--primary"}`}
              disabled={!name.trim()}
              onClick={() => {
                setCreating(false);
                void attempt(() => createInBrowser(name.trim()));
              }}
            >
              <HardDrive size={18} /> Créer dans ce navigateur
            </button>
          ) : null}
        </div>
        <p className="muted small">{canUseFolders ? "Choisissez un dossier vide : le projet (project.json) et ses médias (assets/) y seront enregistrés, lisibles sans connexion." : "Le projet reste sur cet appareil, dans le stockage du navigateur."}</p>
      </Modal>

      <Confirm
        open={toDelete !== null}
        title={toDelete?.kind === "folder" ? "Retirer de la liste ?" : "Supprimer ce projet ?"}
        message={toDelete?.kind === "folder" ? "Le dossier et ses fichiers restent sur votre ordinateur." : "Le projet et ses médias seront effacés de ce navigateur. Cette action est définitive."}
        confirmLabel={toDelete?.kind === "folder" ? "Retirer" : "Supprimer"}
        danger={toDelete?.kind !== "folder"}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          const r = toDelete;
          setToDelete(null);
          if (r) void deleteRecent(r).then(refresh);
        }}
      />
    </div>
  );
}
