// Accueil (tableau de bord) : projets récents (aperçu, auteur, interrupteur « Publié », modifier le nom et l'auteur,
// dupliquer, supprimer),
// nouveau projet (dans un dossier de l'ordinateur), ouvrir un dossier, réglages (publication, templates, plugins), aide ;
// lien et QR code de la page de scan (téléchargeable en SVG) une fois la publication réglée ; en pied de page, la
// version de l'appli et ses nouveautés.

import { BookOpen, Copy, FolderOpen, FolderPlus, HardDrive, Monitor, Pencil, Settings2, Trash, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import type { Project } from "../core/model.ts";
import { type Catalog, type CatalogEntry, publishProject, readCatalog, setPublished } from "../export/publish.ts";
import { publicBase, targetLabel, targetProblem } from "../export/target.ts";
import {
  canUseFolders,
  createInFolder,
  deleteRecent,
  duplicateRecent,
  listRecents,
  openFolder,
  openRecent,
  readRecentThumb,
  renameProject,
  type ProjectStore,
  type RecentProject,
} from "../storage/store.ts";
import { openHelp } from "../help/HelpDialog.tsx";
import { projectFileName } from "../storage/project-file.ts";
import { TEMPLATE, templateFile } from "../theme.ts";
import { VersionFooter } from "./Changelog.tsx";
import { prepareTargets } from "./prepare.ts";
import { LinkTools } from "./PublishDialog.tsx";
import { Editor } from "./state.ts";
import { TargetDialog, useTarget } from "./TargetDialog.tsx";
import { Confirm, Field, Modal } from "./ui.tsx";

/** Dernier auteur saisi : proposé pour le projet suivant (gardé dans ce navigateur). */
const AUTHOR_STORE = "ar:author";
function lastAuthor(): string {
  try {
    return localStorage.getItem(AUTHOR_STORE) ?? "";
  } catch {
    return "";
  }
}
function rememberAuthor(a: string): void {
  try {
    localStorage.setItem(AUTHOR_STORE, a);
  } catch {
    // stockage indisponible : l'auteur sera redemandé
  }
}

/** Interrupteur « Publié » d'un projet du tableau de bord. */
function PublishedSwitch({ name, on, disabled, busy, onToggle }: { name: string; on: boolean; disabled: boolean; busy: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`« ${name} » publié`}
      title={on ? "Publié : visible sur la page de scan. Toucher pour le masquer." : "Non publié. Toucher pour le publier."}
      className={`pub-switch${on ? " is-on" : ""}${busy ? " is-busy" : ""}`}
      disabled={disabled}
      onClick={onToggle}
    >
      <span className="pub-switch__track" aria-hidden>
        <span className="pub-switch__knob" />
      </span>
      <span className="pub-switch__label">{busy ? "…" : on ? "Publié" : "Non publié"}</span>
    </button>
  );
}

export function Home({ onOpen }: { onOpen: (store: ProjectStore, project: Project) => void }) {
  const [recents, setRecents] = useState<RecentProject[] | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("Mon expérience AR");
  const [author, setAuthor] = useState(lastAuthor);
  const [toDelete, setToDelete] = useState<RecentProject | null>(null);
  const [toRename, setToRename] = useState<RecentProject | null>(null);
  const [newName, setNewName] = useState("");
  const [newAuthor, setNewAuthor] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  const target = useTarget();
  const targetReady = targetProblem(target) === "";
  const [settings, setSettings] = useState(false);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogError, setCatalogError] = useState("");
  const [switching, setSwitching] = useState<string | null>(null);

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

  // Liste des projets publiés sur la cible : c'est elle qui dit si un projet est publié (l'appli ne garde rien).
  const [catalogTick, setCatalogTick] = useState(0);
  useEffect(() => {
    if (!targetReady || !online) return;
    let live = true;
    readCatalog(target).then(
      (c) => {
        if (!live) return;
        setCatalog(c);
        setCatalogError("");
      },
      (e: unknown) => {
        if (!live) return;
        setCatalog(null);
        setCatalogError(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [target, targetReady, online, catalogTick]);

  // Aperçus enregistrés à la fermeture des projets (un dossier pas encore autorisé n'en montre pas).
  useEffect(() => {
    if (!recents) return;
    let alive = true;
    const made: string[] = [];
    void Promise.all(recents.map(async (r) => [r.key, await readRecentThumb(r).catch(() => null)] as const)).then((list) => {
      if (!alive) return;
      const next: Record<string, string> = {};
      for (const [key, blob] of list) {
        if (!blob) continue;
        const url = URL.createObjectURL(blob);
        made.push(url);
        next[key] = url;
      }
      setThumbs(next);
    });
    return () => {
      alive = false;
      for (const u of made) URL.revokeObjectURL(u);
    };
  }, [recents]);

  const attempt = async (fn: () => Promise<{ store: ProjectStore; project: Project } | null>) => {
    setError("");
    try {
      const r = await fn();
      if (!r) return;
      // Le projet garde le template de l'éditeur qui l'a créé (ou, pour un ancien projet, qui l'ouvre le premier) :
      // ses pages publiées et ses liens de test seront à ces couleurs.
      r.project.template ??= TEMPLATE.id;
      onOpen(r.store, r.project);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      refresh();
    }
  };

  const duplicate = async (r: RecentProject) => {
    setError("");
    setBusy(`Copie de « ${r.name} »…`);
    try {
      if (await duplicateRecent(r)) refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  };

  const rename = async () => {
    const r = toRename;
    const v = newName.trim();
    const a = newAuthor.trim();
    setToRename(null);
    if (!r || !v || (v === r.name && a === (r.author ?? ""))) return;
    setError("");
    try {
      await renameProject(r, v, a);
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const entryOf = (r: RecentProject): CatalogEntry | undefined => catalog?.projects.find((e) => e.source === r.key);

  /** Publié → masqué, masqué → publié ; un projet jamais publié (ou effacé de la cible) est publié en entier. */
  const toggle = async (r: RecentProject) => {
    if (!targetReady) return setSettings(true);
    const entry = entryOf(r);
    setError("");
    setSwitching(r.key);
    try {
      if (entry) {
        setBusy(`${entry.published ? "Masquage" : "Publication"} de « ${r.name} »…`);
        await setPublished(target, entry.id, !entry.published);
      } else {
        setBusy(`Ouverture de « ${r.name} »…`);
        const { store, project } = await openRecent(r);
        const ed = new Editor(store, project);
        try {
          const step = (msg: string) => setBusy(`« ${r.name} » : ${msg}`);
          await prepareTargets(ed, step);
          const res = await publishProject(target, { project: ed.get().project, store, assetUrl: ed.assetUrl, thumb: await readRecentThumb(r).catch(() => null), source: r.key, onStep: step });
          ed.update((p) => {
            p.publish.server_id = res.id;
            p.publish.published_at = res.updatedAt;
          });
          await ed.saveNow();
          if (res.warnings.length) setError(res.warnings.join(" "));
        } finally {
          ed.dispose();
        }
        refresh();
      }
      setCatalogTick((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSwitching(null);
      setBusy("");
    }
  };

  return (
    <div className="home">
      <header className="home__head">
        {TEMPLATE.logo ? (
          <div className="home__brand">
            <h1>
              <img src={templateFile(TEMPLATE.logo.file)} alt={TEMPLATE.logo.alt} />
            </h1>
            <p className="muted">{TEMPLATE.tagline}</p>
          </div>
        ) : (
          <>
            <span className="home__logo" aria-hidden>
              <img src={templateFile("icon.svg")} alt="" width={44} height={44} />
            </span>
            <div>
              <h1>{TEMPLATE.name}</h1>
              <p className="muted">{TEMPLATE.tagline}</p>
            </div>
          </>
        )}
        {!online ? (
          <span className="pill">
            <WifiOff size={14} /> Hors ligne
          </span>
        ) : null}
      </header>

      {!canUseFolders ? (
        <p className="status status--error">Ce navigateur ne permet pas d'enregistrer un projet dans un dossier de l'ordinateur. Utilisez Chrome ou Edge sur ordinateur.</p>
      ) : null}
      {error ? <p className="status status--error">{error}</p> : null}
      {busy ? (
        <p className="status status--info" role="status" aria-live="polite">
          {busy}
        </p>
      ) : null}

      <div className="home__actions">
        <button type="button" className="card-btn card-btn--primary" disabled={!canUseFolders} onClick={() => setCreating(true)}>
          <FolderPlus size={28} />
          <strong>Nouveau projet</strong>
          <span>Dans un dossier de votre ordinateur</span>
        </button>
        {canUseFolders ? (
          <button type="button" className="card-btn" onClick={() => void attempt(openFolder)}>
            <FolderOpen size={28} />
            <strong>Ouvrir un dossier</strong>
            <span>Un projet AR existant</span>
          </button>
        ) : null}
        <button type="button" className="card-btn" onClick={() => setSettings(true)}>
          <Settings2 size={28} />
          <strong>Réglages</strong>
          <span>{targetReady ? `Publication : ${targetLabel(target)}` : "Publication, templates et plugins"}</span>
        </button>
        <button type="button" className="card-btn" onClick={() => openHelp()}>
          <BookOpen size={28} />
          <strong>Aide</strong>
          <span>Comment créer, animer et publier</span>
        </button>
      </div>

      {targetReady ? (
        <section className="home-scan">
          <h2 className="section-title">Page de scan</h2>
          <p className="muted small">Le lien et le QR code du lecteur, pour tous les projets publiés. Le bouton de téléchargement donne le QR code en SVG, net à toutes les tailles pour l'impression.</p>
          <LinkTools url={publicBase(target)} label="de la page de scan" file="qrcode-page-de-scan.svg" />
        </section>
      ) : null}

      <h2 className="section-title">Projets récents</h2>
      {recents === null ? <p className="muted">Chargement…</p> : null}
      {recents?.length === 0 ? <p className="muted">Aucun projet pour l'instant.</p> : null}
      {catalogError ? <p className="status warn small">Publication : {catalogError}</p> : null}
      <ul className="list list--cards">
        {recents?.map((r) => {
          const thumb = thumbs[r.key];
          const entry = entryOf(r);
          return (
            <li key={r.key} className="list__row">
              <button type="button" className="list__main" onClick={() => void attempt(() => openRecent(r))}>
                {thumb ? (
                  <img className="home-thumb" src={thumb} alt="" />
                ) : (
                  <span className="home-thumb" aria-hidden>
                    {r.kind === "folder" ? <Monitor size={18} /> : <HardDrive size={18} />}
                  </span>
                )}
                <span className="list__label">
                  {r.name}
                  {r.author ? <span className="list__meta">Par {r.author}</span> : null}
                  <span className="list__meta">
                    {r.kind === "folder" ? `Dossier « ${typeof r.handle === "string" ? "" : r.handle.name} »` : "Dans ce navigateur"} · {new Date(r.opened).toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </span>
              </button>
              <PublishedSwitch
                name={r.name}
                on={entry?.published === true}
                busy={switching === r.key}
                disabled={switching !== null || (targetReady && (!online || catalog === null))}
                onToggle={() => void toggle(r)}
              />
              <button
                type="button"
                className="icon-btn"
                aria-label={`Modifier le nom et l'auteur de « ${r.name} »`}
                title="Modifier le nom et l'auteur"
                onClick={() => {
                  setNewName(r.name);
                  setNewAuthor(r.author ?? "");
                  setToRename(r);
                }}
              >
                <Pencil size={16} />
              </button>
              <button type="button" className="icon-btn" aria-label={`Dupliquer « ${r.name} »`} title={r.kind === "folder" ? "Dupliquer dans un autre dossier" : "Dupliquer"} disabled={busy !== ""} onClick={() => void duplicate(r)}>
                <Copy size={16} />
              </button>
              <button type="button" className="icon-btn" aria-label={r.kind === "folder" ? "Retirer de la liste" : "Supprimer le projet"} title={r.kind === "folder" ? "Retirer de la liste" : "Supprimer le projet"} onClick={() => setToDelete(r)}>
                <Trash size={16} />
              </button>
            </li>
          );
        })}
      </ul>

      <VersionFooter />
      {TEMPLATE.footer ? (
        <a className="brand-footer" href={TEMPLATE.footer.href} target="_blank" rel="noopener">
          <img src={templateFile(TEMPLATE.footer.logo)} alt={TEMPLATE.footer.alt} />
          <span>{TEMPLATE.footer.text}</span>
        </a>
      ) : null}

      <TargetDialog open={settings} onClose={() => setSettings(false)} />

      <Modal open={creating} onClose={() => setCreating(false)} title="Nouveau projet">
        <Field label="Nom du projet">
          <input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Auteur" hint="Facultatif : votre nom, ou celui de l'élève. Modifiable ensuite depuis l'accueil.">
          <input className="input" value={author} maxLength={80} autoComplete="name" onChange={(e) => setAuthor(e.target.value)} />
        </Field>
        <div className="stack">
          <button
            type="button"
            className="btn btn--primary"
            disabled={!name.trim()}
            onClick={() => {
              setCreating(false);
              rememberAuthor(author.trim());
              void attempt(() => createInFolder(name.trim(), author.trim()));
            }}
          >
            <FolderPlus size={18} /> Choisir le dossier du projet…
          </button>
        </div>
        <p className="muted small">Choisissez un dossier vide : le projet (« {projectFileName(name)} ») et ses médias (assets/) y seront enregistrés, lisibles sans connexion.</p>
      </Modal>

      <Modal open={toRename !== null} onClose={() => setToRename(null)} title="Modifier le projet">
        <Field label="Nom du projet">
          <input
            className="input"
            value={newName}
            maxLength={60}
            autoFocus
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void rename();
            }}
          />
        </Field>
        <Field label="Auteur">
          <input
            className="input"
            value={newAuthor}
            maxLength={80}
            onChange={(e) => setNewAuthor(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void rename();
            }}
          />
        </Field>
        {toRename?.kind === "folder" ? <p className="muted small">Le fichier .ar prend le nouveau nom ; le nom du dossier sur l'ordinateur ne change pas.</p> : null}
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={() => setToRename(null)}>
            Annuler
          </button>
          <button type="button" className="btn btn--primary" disabled={!newName.trim()} onClick={() => void rename()}>
            Enregistrer
          </button>
        </div>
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
