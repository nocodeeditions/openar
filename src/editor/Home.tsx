// Accueil (tableau de bord) : projets récents (aperçu, auteur, interrupteur « Publié », modifier les infos du projet,
// dupliquer, supprimer),
// nouveau projet (dans un dossier de l'ordinateur, avec son cartel : auteurs, année, promo, miniature…), ouvrir un
// dossier, réglages (publication, templates, plugins), aide, catalogue du template (s'il en a un : projets en ligne,
// administration réservée, CatalogueDialog.tsx) ;
// lien et QR code de la page de scan (téléchargeable en SVG) une fois la publication réglée, ou, pour un template avec
// catalogue, ceux de son lecteur (tous les projets du catalogue, ou ceux d'une année pour une exposition) ; en pied de page, la
// version de l'appli et ses nouveautés.

import { BookOpen, Copy, FolderOpen, FolderPlus, HardDrive, Library, Monitor, Pencil, Settings2, Trash, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { cardProblems, type CoverShape, missingSentence } from "../core/card.ts";
import type { Project } from "../core/model.ts";
import { catalogueReader, listCatalogue } from "../export/catalogue.ts";
import { type TargetList, type TargetEntry, publishProject, readTargetList, setPublished } from "../export/publish.ts";
import { publicBase, targetLabel, targetProblem } from "../export/target.ts";
import {
  canUseFolders,
  createInFolder,
  deleteRecent,
  duplicateRecent,
  listRecents,
  openFolder,
  openRecent,
  readRecentProject,
  peekRecentProject,
  readRecentThumb,
  type ProjectStore,
  type RecentProject,
  updateProjectInfo,
} from "../storage/store.ts";
import { openHelp } from "../help/HelpDialog.tsx";
import { projectFileName } from "../storage/project-file.ts";
import { projectTheme, THEME, themeById, themeFile } from "../sdk/themes.ts";
import { type CardDraft, CardForm, type CoverContext, draftFrom, draftProblems, draftToCard } from "./CardForm.tsx";
import { CatalogueDialog } from "./CatalogueDialog.tsx";
import { coverContext, coverToSave, projectCover } from "./cover.ts";
import { VersionFooter } from "./Changelog.tsx";
import { prepareTargets } from "./prepare.ts";
import { LinkTools } from "./LinkTools.tsx";
import { Editor } from "./state.ts";
import { TargetDialog, useTarget } from "./TargetDialog.tsx";
import { Confirm, Field, Modal } from "./ui.tsx";

/** Le cartel demande la promo quand le thème de l'éditeur le dit (« card.promo » de theme.json). */
const PROMO = THEME.card.promo;

/** Premier auteur saisi en dernier (nom et Instagram) : proposé pour le projet suivant (gardé dans ce navigateur). */
const AUTHOR_STORE = "ar:author";
function lastAuthor(): { name: string; instagram: string } {
  try {
    const raw = localStorage.getItem(AUTHOR_STORE) ?? "";
    // Avant la 0.27 : le nom seul.
    if (!raw.startsWith("{")) return { name: raw, instagram: "" };
    const v: unknown = JSON.parse(raw);
    const name: unknown = typeof v === "object" && v !== null ? Reflect.get(v, "name") : "";
    const instagram: unknown = typeof v === "object" && v !== null ? Reflect.get(v, "instagram") : "";
    return { name: typeof name === "string" ? name : "", instagram: typeof instagram === "string" ? instagram : "" };
  } catch {
    return { name: "", instagram: "" };
  }
}
function rememberAuthor(a: { name: string; instagram: string } | undefined): void {
  if (!a) return;
  try {
    localStorage.setItem(AUTHOR_STORE, JSON.stringify({ name: a.name.trim(), instagram: a.instagram.trim() }));
  } catch {
    // stockage indisponible : l'auteur sera redemandé
  }
}

/** Miniature d'un projet récent pour l'accueil : celle qui sera publiée ; l'aperçu de la vue 3D à défaut. */
async function recentCover(r: RecentProject): Promise<Blob | null> {
  const snapshot = () => readRecentThumb(r).catch(() => null);
  try {
    const open = await peekRecentProject(r);
    return open ? ((await projectCover(open.project, open.store, snapshot)) ?? (await snapshot())) : await snapshot();
  } catch {
    return snapshot();
  }
}

/** Nouveau projet : pas encore d'image cible ni de miniature enregistrée. */
const NEW_COVER: CoverContext = { hasTarget: false, load: () => Promise.resolve(null) };

/** Brouillon d'un nouveau projet : le dernier auteur saisi, l'année en cours. */
function newDraft(): CardDraft {
  const d = draftFrom("Mon expérience AR", undefined);
  d.authors = [lastAuthor()];
  return d;
}

/** Interrupteur « Publié » d'un projet du tableau de bord. */
function PublishedSwitch({ name, on, disabled, busy, onToggle }: { name: string; on: boolean; disabled: boolean; busy: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`« ${name} » publié`}
      title={on ? `Publié : visible ${THEME.catalogue ? `dans le lecteur ${THEME.label}` : "sur la page de scan"}. Toucher pour le masquer.` : "Non publié. Toucher pour le publier."}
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
  const [draft, setDraft] = useState<CardDraft>(newDraft);
  const [toDelete, setToDelete] = useState<RecentProject | null>(null);
  const [toRename, setToRename] = useState<RecentProject | null>(null);
  /** Fenêtre « Modifier le projet » : le cartel lu dans le fichier du projet (null : en cours de lecture). */
  const [editDraft, setEditDraft] = useState<CardDraft | null>(null);
  const [editPromo, setEditPromo] = useState(PROMO);
  /** Miniature du projet modifié : image cible, lecture des images, format de la miniature importée enregistrée. */
  const [editCover, setEditCover] = useState<{ ctx: CoverContext; shape: CoverShape | null }>({ ctx: NEW_COVER, shape: null });
  const [online, setOnline] = useState(navigator.onLine);
  const target = useTarget();
  const targetReady = targetProblem(target) === "";
  const [settings, setSettings] = useState(false);
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  /** Nombre de projets en ligne dans le catalogue du template ; null : pas encore lu (ou pas de catalogue). */
  const [catalogueCount, setCatalogueCount] = useState<number | null>(null);
  const [targetList, setTargetList] = useState<TargetList | null>(null);
  const [catalogError, setCatalogError] = useState("");
  const [switching, setSwitching] = useState<string | null>(null);

  const refresh = () => {
    listRecents()
      .then(setRecents)
      .catch(() => setRecents([]));
  };
  useEffect(refresh, []);
  useEffect(() => {
    const url = THEME.catalogue;
    if (!url || !online) return;
    let live = true;
    listCatalogue(url)
      .then((r) => live && setCatalogueCount(r.total))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [online]);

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
    readTargetList(target).then(
      (c) => {
        if (!live) return;
        setTargetList(c);
        setCatalogError("");
      },
      (e: unknown) => {
        if (!live) return;
        setTargetList(null);
        setCatalogError(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [target, targetReady, online, catalogTick]);

  // Miniature de chaque projet, la même que celle publiée (cartel, catalogue) : image importée dans les infos, image
  // cible, ou aperçu de la vue 3D enregistré à la fermeture du projet. Un dossier pas encore autorisé n'en montre pas.
  useEffect(() => {
    if (!recents) return;
    let alive = true;
    const made: string[] = [];
    void Promise.all(recents.map(async (r) => [r.key, await recentCover(r)] as const)).then((list) => {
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

  /** Ouvre « Modifier le projet » : nom et cartel lus dans le fichier du projet. */
  const edit = (r: RecentProject) => {
    setError("");
    setEditDraft(null);
    setToRename(r);
    readRecentProject(r).then(
      ({ project: p, store }) => {
        const ctx = coverContext(p, store);
        setEditCover({ ctx, shape: p.card?.cover?.source === "image" ? p.card.cover.shape : null });
        setEditDraft(draftFrom(p.name, p.card, p.author, ctx.hasTarget));
        setEditPromo(projectTheme(p).card.promo);
      },
      (e: unknown) => {
        setToRename(null);
        setError(e instanceof Error ? e.message : String(e));
      },
    );
  };

  const rename = async () => {
    const r = toRename;
    const d = editDraft;
    if (!r || !d || draftProblems(d, { promo: editPromo, publish: false }).length) return;
    setToRename(null);
    setError("");
    try {
      await updateProjectInfo(r, d.name.trim(), draftToCard(d), await coverToSave(d, editCover.ctx, editCover.shape));
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const entryOf = (r: RecentProject): TargetEntry | undefined => targetList?.projects.find((e) => e.source === r.key);

  /** Publié → masqué, masqué → publié ; un projet jamais publié (ou effacé de la cible) est publié en entier. */
  const toggle = async (r: RecentProject) => {
    if (!targetReady) return setSettings(true);
    const entry = entryOf(r);
    setError("");
    setSwitching(r.key);
    try {
      if (entry) {
        setBusy(`${entry.published ? "Masquage" : "Publication"} de « ${r.name} »…`);
        await setPublished(target, entry.id, !entry.published, (tpl) => (themeById(tpl) ?? THEME).catalogue);
      } else {
        setBusy(`Ouverture de « ${r.name} »…`);
        const { store, project } = await openRecent(r, THEME.id);
        // Pas de publication sans le cartel complet et l'accord des auteurs.
        const missing = cardProblems(project.name, project.card, { promo: projectTheme(project).card.promo, publish: true });
        if (missing.length) {
          edit(r);
          setError(`Avant de publier « ${project.name} », complétez les infos du projet : ${missingSentence(missing).replace(/^I/, "i")}`);
          return;
        }
        const ed = new Editor(store, project);
        try {
          const step = (msg: string) => setBusy(`« ${r.name} » : ${msg}`);
          await prepareTargets(ed, step);
          const thumb = await projectCover(ed.get().project, store, () => readRecentThumb(r).catch(() => null));
          const res = await publishProject(target, { project: ed.get().project, store, assetUrl: ed.assetUrl, thumb, source: r.key, catalogue: projectTheme(project).catalogue, onStep: step });
          ed.update((p) => {
            p.publish.server_id = res.id;
            p.publish.published_at = res.updatedAt;
            if (res.listing?.accepted && res.listing.id) p.publish.catalogue_id = res.listing.id;
          });
          await ed.saveNow();
          const problems = res.listing && !res.listing.accepted ? [`Pas encore dans le catalogue : ${res.listing.problems.join(" ")}`] : [];
          if (res.warnings.length || problems.length) setError([...res.warnings, ...problems].join(" "));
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
        {THEME.logo ? (
          <div className="home__brand">
            <h1>
              <img src={themeFile(THEME.logo.file)} alt={THEME.logo.alt} />
            </h1>
            <p className="muted">{THEME.tagline}</p>
          </div>
        ) : (
          <>
            <span className="home__logo" aria-hidden>
              <img src={themeFile("icon.svg")} alt="" width={44} height={44} />
            </span>
            <div>
              <h1>{THEME.name}</h1>
              <p className="muted">{THEME.tagline}</p>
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
          <button type="button" className="card-btn" onClick={() => void attempt(() => openFolder(THEME.id))}>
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
        {THEME.catalogue ? (
          <button type="button" className="card-btn" onClick={() => setCatalogueOpen(true)}>
            <Library size={28} />
            <strong>Catalogue</strong>
            <span>{catalogueCount === null ? `Les projets ${THEME.label} en ligne` : `${catalogueCount} projet${catalogueCount > 1 ? "s" : ""} ${THEME.label} en ligne`}</span>
          </button>
        ) : null}
      </div>
      {THEME.catalogue ? <CatalogueDialog theme={THEME} open={catalogueOpen} onClose={() => setCatalogueOpen(false)} onCount={setCatalogueCount} /> : null}

      {THEME.catalogue ? (
        <ReaderSection catalogue={THEME.catalogue} label={THEME.label} />
      ) : targetReady ? (
        <section className="home-scan">
          <h2 className="section-title">Page de scan</h2>
          <p className="muted small">Le lien et le QR code du lecteur, pour tous les projets publiés sur une même cible de diffusion. Le bouton de téléchargement donne le QR code en SVG, net à toutes les tailles pour l'impression.</p>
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
              <button type="button" className="list__main" onClick={() => void attempt(() => openRecent(r, THEME.id))}>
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
                  {r.template ? <span className="list__meta">Template : {themeById(r.template)?.name ?? r.template}</span> : null}
                  <span className="list__meta">
                    {r.kind === "folder" ? `Dossier « ${typeof r.handle === "string" ? "" : r.handle.name} »` : "Dans ce navigateur"} · {new Date(r.opened).toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </span>
              </button>
              <PublishedSwitch
                name={r.name}
                on={entry?.published === true}
                busy={switching === r.key}
                disabled={switching !== null || (targetReady && (!online || targetList === null))}
                onToggle={() => void toggle(r)}
              />
              <button
                type="button"
                className="icon-btn"
                aria-label={`Modifier les infos de « ${r.name} » (titre, auteurs, cartel)`}
                title="Modifier les infos du projet (titre, auteurs, cartel)"
                onClick={() => edit(r)}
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
      {THEME.footer ? (
        <a className="brand-footer" href={THEME.footer.href} target="_blank" rel="noopener">
          <img src={themeFile(THEME.footer.logo)} alt={THEME.footer.alt} />
          <span>{THEME.footer.text}</span>
        </a>
      ) : null}

      <TargetDialog open={settings} onClose={() => setSettings(false)} />

      <Modal open={creating} onClose={() => setCreating(false)} title="Nouveau projet" wide>
        <CardForm value={draft} onChange={setDraft} promo={PROMO} cover={NEW_COVER} />
        {draftProblems(draft, { promo: PROMO, publish: false }).length ? <p className="status warn small">{missingSentence(draftProblems(draft, { promo: PROMO, publish: false }))}</p> : null}
        <div className="stack">
          <button
            type="button"
            className="btn btn--primary"
            disabled={draftProblems(draft, { promo: PROMO, publish: false }).length > 0}
            onClick={() => {
              setCreating(false);
              rememberAuthor(draft.authors[0]);
              const d = draft;
              void attempt(async () => {
                const r = await createInFolder(d.name.trim(), draftToCard(d), THEME.id);
                const cover = r ? await coverToSave(d, NEW_COVER, null) : null;
                if (r && cover) await r.store.writeCover(cover);
                return r;
              });
            }}
          >
            <FolderPlus size={18} /> Choisir le dossier du projet…
          </button>
        </div>
        <p className="muted small">Choisissez un dossier vide : le projet (« {projectFileName(draft.name)} ») et ses médias (assets/) y seront enregistrés, lisibles sans connexion.</p>
      </Modal>

      <Modal open={toRename !== null} onClose={() => setToRename(null)} title="Modifier le projet" wide>
        {editDraft ? (
          <>
            <CardForm value={editDraft} onChange={setEditDraft} promo={editPromo} cover={editCover.ctx} />
            {toRename?.kind === "folder" ? <p className="muted small">Le fichier .ar prend le nouveau titre ; le nom du dossier sur l'ordinateur ne change pas.</p> : null}
            {draftProblems(editDraft, { promo: editPromo, publish: false }).length ? <p className="status warn small">{missingSentence(draftProblems(editDraft, { promo: editPromo, publish: false }))}</p> : null}
          </>
        ) : (
          <p className="muted">Lecture du projet…</p>
        )}
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={() => setToRename(null)}>
            Annuler
          </button>
          <button type="button" className="btn btn--primary" disabled={!editDraft || draftProblems(editDraft, { promo: editPromo, publish: false }).length > 0} onClick={() => void rename()}>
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

/**
 * Template avec catalogue : le lien et le QR code de son lecteur, seule adresse publique des projets (on vise
 * n'importe quelle image du catalogue, ou on choisit dans la liste « World »). Pour une exposition, le même lecteur
 * limité aux projets d'une année (?annee=).
 */
function ReaderSection({ catalogue, label }: { catalogue: string; label: string }) {
  const [reader, setReader] = useState<string | null>(null);
  const [year, setYear] = useState("");
  useEffect(() => {
    let live = true;
    void catalogueReader(catalogue).then((r) => live && setReader(r));
    return () => {
      live = false;
    };
  }, [catalogue]);
  if (!reader) return null;
  const y = Number(year);
  const yearOk = /^\d{4}$/.test(year) && y >= 1990 && y <= 2100;
  return (
    <section className="home-scan">
      <h2 className="section-title">Lecteur {label}</h2>
      <p className="muted small">Un seul lien et un seul QR code pour tous les projets du catalogue {label} : on vise n'importe quelle image, ou on choisit un projet dans la liste « World ». Le bouton de téléchargement donne le QR code en SVG, net à toutes les tailles pour l'impression.</p>
      <LinkTools url={reader} label={`du lecteur ${label}`} file={`qrcode-lecteur-${label.toLowerCase()}.svg`} />
      <Field label="Pour une exposition : seulement les projets d'une année" hint="Le lecteur ne reconnaît alors que les images des projets de cette année (cartel), et ne liste qu'eux.">
        <input className="input" type="text" inputMode="numeric" maxLength={4} placeholder={String(new Date().getFullYear())} value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))} />
      </Field>
      {yearOk ? <LinkTools url={`${reader}?annee=${y}`} label={`du lecteur ${label} (${y})`} file={`qrcode-lecteur-${label.toLowerCase()}-${y}.svg`} /> : null}
    </section>
  );
}
