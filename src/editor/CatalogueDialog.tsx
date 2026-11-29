// Catalogue du template de l'éditeur (`catalogue` de theme.json, docs/catalogue.md), ouvert depuis l'accueil :
// - pour tout le monde, les projets référencés et accessibles en ligne, avec leur lien dans le lecteur ;
// - pour l'administrateur du catalogue seulement (le compte choisi dans les réglages du plugin WordPress, avec un mot
//   de passe d'application) : tous les projets, masqués et plus accessibles compris, et les actions Masquer / Afficher,
//   Revérifier, Supprimer. C'est le catalogue qui contrôle chaque action : l'interface ne fait que la demander.

import { Eye, EyeOff, ExternalLink, Lock, LogOut, RefreshCw, Trash } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cardByline } from "../core/card.ts";
import {
  adminAction,
  adminDelete,
  adminLogin,
  adminProjects,
  type CatalogueLogin,
  type CatalogueProject,
  forgetLogin,
  listCatalogue,
  rememberLogin,
  savedLogin,
} from "../export/catalogue.ts";
import type { ThemeManifest } from "../sdk/themes.ts";
import { Confirm, Field, Modal, Toggle } from "./ui.tsx";

const dateFr = (iso: string): string => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "";
};

export function CatalogueDialog({ theme, open, onClose, onCount }: { theme: ThemeManifest; open: boolean; onClose: () => void; onCount?: (n: number) => void }) {
  const url = theme.catalogue ?? "";
  const [projects, setProjects] = useState<CatalogueProject[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  /** Administrateur connecté (nom du compte) ; null : vue publique. */
  const [admin, setAdmin] = useState<string | null>(null);
  const [login, setLogin] = useState<CatalogueLogin | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [onDevice, setOnDevice] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<CatalogueProject | null>(null);

  const load = useCallback(
    async (l: CatalogueLogin | null) => {
      if (!url) return;
      setError("");
      try {
        if (l) {
          const all = await adminProjects(url, l);
          setProjects(all);
        } else {
          const r = await listCatalogue(url);
          setProjects(r.projects);
          setTotal(r.total);
          onCount?.(r.total);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setProjects((p) => p ?? []);
      }
    },
    [url, onCount],
  );

  // À l'ouverture : l'administrateur reconnu (identifiants de la session ou de cet appareil), sinon la vue publique.
  useEffect(() => {
    if (!open || !url) return;
    const l = savedLogin(url);
    void (async () => {
      if (l) {
        try {
          setAdmin(await adminLogin(url, l));
          setLogin(l);
          await load(l);
          return;
        } catch {
          setAdmin(null);
          setLogin(null);
        }
      }
      await load(null);
    })();
  }, [open, url, load]);

  const connect = async () => {
    const l = { user: user.trim(), password: password.trim() };
    if (!l.user || !l.password) return;
    setBusy("Connexion…");
    setError("");
    try {
      const name = await adminLogin(url, l);
      rememberLogin(url, l, onDevice);
      setAdmin(name);
      setLogin(l);
      setPassword("");
      setShowLogin(false);
      await load(l);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async () => {
    forgetLogin(url);
    setAdmin(null);
    setLogin(null);
    await load(null);
  };

  const act = async (p: CatalogueProject, action: "hide" | "show" | "recheck") => {
    if (!login) return;
    setBusy(action === "recheck" ? `Vérification de « ${p.name} »…` : null);
    setError("");
    try {
      const next = await adminAction(url, login, p.id, action);
      if (next) setProjects((list) => (list ?? []).map((x) => (x.id === p.id ? next : x)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    const p = toDelete;
    setToDelete(null);
    if (!p || !login) return;
    setError("");
    try {
      await adminDelete(url, login, p.id);
      setProjects((list) => (list ?? []).filter((x) => x.id !== p.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const name = theme.label;
  return (
    <Modal open={open} onClose={onClose} title={`Catalogue ${name}`} wide>
      <p className="muted">
        Les projets {name} référencés et accessibles en ligne. Chacun s'ouvre dans le lecteur {name}. Pour y apparaître : fenêtre Publier, « Demander à apparaître dans le catalogue ».
      </p>
      {admin ? (
        <div className="catalogue-admin">
          <span className="small">
            <Lock size={14} /> Administration : {admin}
          </span>
          <button type="button" className="btn btn--ghost" onClick={() => void disconnect()}>
            <LogOut size={16} /> Se déconnecter
          </button>
        </div>
      ) : null}
      {error ? <p className="status status--error">{error}</p> : null}
      {busy ? (
        <p className="status status--info" role="status" aria-live="polite">
          {busy}
        </p>
      ) : null}
      {projects === null ? <p className="muted">Chargement…</p> : null}
      {projects?.length === 0 && !error ? <p className="muted">Aucun projet dans le catalogue pour l'instant.</p> : null}
      {projects?.length ? <p className="muted small">{admin ? `${projects.length} projet(s) au catalogue, dont ${projects.filter((x) => x.state === "ok" && !x.hidden).length} visible(s).` : `${total} projet(s) en ligne.`}</p> : null}
      <ul className="list list--cards catalogue-list">
        {projects?.map((p) => {
          const shown = p.state === "ok" && !p.hidden;
          return (
            // L'état se lit à la pastille et au mot : pas de ligne grisée, qui atténuerait la pastille rouge.
            <li key={p.id} className="list__row">
              <div className="list__main">
                {p.thumb ? <img className="home-thumb" src={p.thumb} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} /> : <span className="home-thumb" aria-hidden />}
                <span className="list__label">
                  {p.name}
                  {p.card ? <span className="list__meta">{cardByline(p.card)}</span> : null}
                  <span className="list__meta catalogue-state">
                    {/* Pastille verte (accessible) ou rouge (plus accessible), toujours doublée du mot. */}
                    <span className={`state-dot state-dot--${p.state === "ok" ? "ok" : "off"}`} aria-hidden />
                    {p.state === "ok" ? "Accessible" : "Plus accessible"}
                    {p.hidden ? " · Masqué" : ""} · Mis à jour le {dateFr(p.updatedAt)}
                  </span>
                  {admin && p.state !== "ok"
                    ? p.problems.map((pb) => (
                        <span key={pb} className="list__meta catalogue-problem">
                          {pb}
                        </span>
                      ))
                    : null}
                </span>
              </div>
              {p.reader && shown ? (
                <a className="icon-btn" href={p.reader} target="_blank" rel="noopener" aria-label={`Ouvrir « ${p.name} » dans le lecteur`} title="Ouvrir dans le lecteur">
                  <ExternalLink size={16} />
                </a>
              ) : null}
              {admin ? (
                <>
                  <button type="button" className="icon-btn" disabled={busy !== null} aria-label={p.hidden ? `Afficher « ${p.name} »` : `Masquer « ${p.name} »`} title={p.hidden ? "Afficher" : "Masquer"} onClick={() => void act(p, p.hidden ? "show" : "hide")}>
                    {p.hidden ? <Eye size={16} /> : <EyeOff size={16} />}
                  </button>
                  <button type="button" className="icon-btn" disabled={busy !== null} aria-label={`Revérifier « ${p.name} »`} title="Revérifier" onClick={() => void act(p, "recheck")}>
                    <RefreshCw size={16} />
                  </button>
                  <button type="button" className="icon-btn" disabled={busy !== null} aria-label={`Supprimer « ${p.name} » du catalogue`} title="Supprimer du catalogue" onClick={() => setToDelete(p)}>
                    <Trash size={16} />
                  </button>
                </>
              ) : null}
            </li>
          );
        })}
      </ul>
      {!admin ? (
        <div className="publish-link">
          <button type="button" className="fold__head small" aria-expanded={showLogin} onClick={() => setShowLogin(!showLogin)}>
            <Lock size={14} /> Administration du catalogue
          </button>
          {showLogin ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                void connect();
              }}
            >
              <p className="muted small">
                Réservée au compte WordPress choisi dans les réglages du catalogue, avec un mot de passe d'application (WordPress › Profil › Mots de passe d'application). Il n'est envoyé qu'au catalogue.
              </p>
              <Field label="Identifiant WordPress">
                <input className="input" value={user} autoComplete="username" spellCheck={false} onChange={(e) => setUser(e.target.value)} />
              </Field>
              <Field label="Mot de passe d'application">
                <input className="input" type="password" value={password} autoComplete="current-password" spellCheck={false} onChange={(e) => setPassword(e.target.value)} />
              </Field>
              <Toggle checked={onDevice} onChange={setOnDevice} label="Rester connecté sur cet appareil" />
              <div className="row row--wrap">
                <button type="submit" className="btn btn--primary" disabled={busy !== null || !user.trim() || !password.trim()}>
                  <Lock size={16} /> Se connecter
                </button>
              </div>
            </form>
          ) : null}
        </div>
      ) : null}
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Fermer
        </button>
      </div>
      <Confirm
        open={toDelete !== null}
        title={`Supprimer « ${toDelete?.name ?? ""} » du catalogue ?`}
        message="Le projet n'apparaît plus dans le catalogue ni dans le lecteur. Ses fichiers en ligne ne sont pas touchés, et une nouvelle demande de l'auteur pourra l'y remettre : pour l'écarter durablement, masquez-le plutôt."
        confirmLabel="Supprimer"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={() => void remove()}
      />
    </Modal>
  );
}
