// « Publier » : dépose le projet sur la cible de diffusion (bucket S3 ou FTP, voir « Diffusion »), sans date
// d'expiration. La page de scan de la cible le reconnaît (scènes ancrées sur une image) et le liste dans « World »
// (scène posée au sol ou au mur). Republier met à jour le même projet ; dépublier le retire de la cible. La page de
// scan a un seul lien (et QR code) pour tous les projets ; un lien direct vers le projet existe en option.
// Pas de publication sans le cartel complet (titre, auteurs, année, promo si le thème la demande) et l'accord des auteurs : la fenêtre
// le montre et permet de le compléter (« Infos du projet »).
// Catalogue du template (`catalogue` de theme.json, docs/catalogue.md) : une fois le projet publié, l'auteur peut
// demander à y apparaître ; le catalogue vérifie lui-même que le projet est accessible.

import { BookOpen, CloudUpload, EyeOff, IdCard, Link2, ScanLine } from "lucide-react";
import { useMemo, useState } from "react";
import { cardProblems, missingSentence } from "../core/card.ts";
import { isFixedView, setProjectCard } from "../core/model.ts";
import { type CatalogueAnswer, requestListing } from "../export/catalogue.ts";
import { publishProject, removeProject } from "../export/publish.ts";
import { publicBase, targetProblem } from "../export/target.ts";
import { HelpLink } from "../help/HelpDialog.tsx";
import { projectTheme } from "../sdk/themes.ts";
import { type CardDraft, CardForm, draftFrom, draftProblems, draftToCard } from "./CardForm.tsx";
import { coverContext, coverToSave, projectCover } from "./cover.ts";
import { prepareTargets } from "./prepare.ts";
import { type Editor, useEditor } from "./state.ts";
import { TargetDialog, TargetSummary, useTarget } from "./TargetDialog.tsx";
import { LinkTools } from "./LinkTools.tsx";
import { TargetSections } from "./targetPlugins.tsx";
import { Confirm, Modal } from "./ui.tsx";

interface Result {
  images: number;
  world: boolean;
  warnings: string[];
}

export function PublishDialog({ ed, open, onClose, snapshot }: { ed: Editor; open: boolean; onClose: () => void; snapshot: () => Promise<Blob | null> }) {
  const st = useEditor(ed);
  const target = useTarget();
  const pub = st.project.publish;
  const id = pub.server_id;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [askUnpublish, setAskUnpublish] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [settings, setSettings] = useState(false);
  const [listing, setListing] = useState<CatalogueAnswer | null>(null);
  const base = publicBase(target);
  const ready = targetProblem(target) === "";
  const theme = projectTheme(st.project);
  const promo = theme.card.promo;
  const missing = cardProblems(st.project.name, st.project.card, { promo, publish: true });
  /** Infos du projet (cartel) en cours de modification ; null : repliées. */
  const [cardDraft, setCardDraft] = useState<CardDraft | null>(null);
  const cover = useMemo(() => coverContext(st.project, ed.store), [st.project, ed.store]);
  const openCard = () => setCardDraft(draftFrom(st.project.name, st.project.card, st.project.author, cover.hasTarget));
  const saveCard = async () => {
    const d = cardDraft;
    if (!d || draftProblems(d, { promo, publish: false }).length) return;
    try {
      const c = st.project.card?.cover;
      const blob = await coverToSave(d, cover, c?.source === "image" ? c.shape : null);
      if (blob) await ed.store.writeCover(blob);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    ed.update((p) => {
      p.name = d.name.trim();
      setProjectCard(p, draftToCard(d));
    });
    setCardDraft(null);
  };
  const link = id && base ? `${base}p/${id}/` : "";
  /** Scène « World » (la première posée au sol, au mur ou géolocalisée) : son réglage « Visite » vaut pour toute la visite. */
  const worldScene = st.project.scenes.find((s) => s.anchor !== "Image");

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
      await prepareTargets(ed, setBusy);
      const thumb = await projectCover(ed.get().project, ed.store, snapshot);
      const r = await publishProject(target, { project: ed.get().project, store: ed.store, assetUrl: ed.assetUrl, thumb, source: ed.store.key, onStep: setBusy });
      setPublished(r.id, r.updatedAt);
      await ed.saveNow();
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const askListing = async () => {
    if (!theme.catalogue || !link) return;
    setListing(null);
    setBusy("Demande au catalogue (il vérifie le projet publié)…");
    try {
      setListing(await requestListing(theme.catalogue, link));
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
    setBusy("Retrait de la cible de diffusion…");
    try {
      await removeProject(target, sid);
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
    <Modal open={open} onClose={onClose} title="Publier" wide={cardDraft !== null}>
      <p className="muted">
        Le projet est déposé sur la cible de diffusion. La page de scan le reconnaît : ses scènes ancrées sur une image apparaissent quand on vise l'image, et le projet figure dans la liste « World » s'il a une scène posée au sol ou au mur.
      </p>
      {worldScene ? (
        <p className="muted small">
          Visite (scène « {worldScene.name} ») : {isFixedView(worldScene) ? "point de vue fixe" : "se déplacer autour"}. À changer dans Propriétés de la scène › Visite.
        </p>
      ) : null}
      <TargetSummary t={target} onSettings={() => setSettings(true)} />
      <div className="publish-link">
        <button type="button" className="fold__head small" aria-expanded={cardDraft !== null} onClick={() => (cardDraft ? setCardDraft(null) : openCard())}>
          <IdCard size={14} /> Infos du projet (cartel)
        </button>
        {missing.length && !cardDraft ? <p className="status warn small">Pour publier : {missingSentence(missing).replace(/^I/, "i")} Ouvrez « Infos du projet » ci-dessus.</p> : null}
        {cardDraft ? (
          <div className="stack">
            <CardForm value={cardDraft} onChange={setCardDraft} promo={promo} cover={cover} />
            {draftProblems(cardDraft, { promo, publish: true }).length ? <p className="status warn small">{missingSentence(draftProblems(cardDraft, { promo, publish: true }))}</p> : null}
            <div className="row row--wrap">
              <button type="button" className="btn btn--ghost" onClick={() => setCardDraft(null)}>
                Annuler
              </button>
              <button type="button" className="btn btn--primary" disabled={draftProblems(cardDraft, { promo, publish: false }).length > 0} onClick={() => void saveCard()}>
                Enregistrer les infos
              </button>
            </div>
          </div>
        ) : null}
      </div>
      <p className={`status status--${id ? "done" : "info"}`}>{id ? `Publié${when ? ` · dernière mise à jour le ${when}` : ""}. Les modifications faites depuis ne sont en ligne qu'après « Mettre à jour ».` : "Pas encore publié."}</p>
      <div className="row row--wrap">
        <button type="button" className="btn btn--primary" disabled={busy !== null || !ready || missing.length > 0 || cardDraft !== null} onClick={() => void publish()}>
          <CloudUpload size={18} /> {id ? "Mettre à jour" : "Publier"}
        </button>
        {id ? (
          <button type="button" className="btn btn--danger-ghost" disabled={busy !== null || !ready} onClick={() => setAskUnpublish(true)}>
            <EyeOff size={18} /> Dépublier
          </button>
        ) : null}
      </div>
      {busy ? (
        <p className="status status--info" role="status" aria-live="polite">
          {busy}
        </p>
      ) : null}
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
      {base ? (
        <div className="publish-link stack">
          <p className="small">
            <ScanLine size={14} /> Page de scan : un seul lien et un seul QR code pour tous les projets publiés.
          </p>
          <LinkTools url={base} label="de la page de scan" file="qrcode-page-de-scan.svg" />
        </div>
      ) : null}
      {link ? (
        <div className="publish-link">
          <button type="button" className="fold__head small" aria-expanded={showLink} onClick={() => setShowLink(!showLink)}>
            <Link2 size={14} /> Lien direct vers ce projet (option)
          </button>
          {showLink ? (
            <div className="stack">
              <p className="muted small">Pour partager ce projet seul, sans passer par la page de scan.</p>
              <LinkTools url={link} label="de ce projet" file={`qrcode-${id ?? "projet"}.svg`} />
            </div>
          ) : null}
        </div>
      ) : null}
      {theme.catalogue ? (
        <div className="publish-link stack">
          <p className="small">
            <BookOpen size={14} /> Catalogue {theme.label} : les projets accessibles (en ligne, avec leurs infos et l'accord des auteurs) y sont présentés et s'ouvrent dans le lecteur {theme.label}.
          </p>
          {link ? (
            <div className="row row--wrap">
              <button type="button" className="btn" disabled={busy !== null} onClick={() => void askListing()}>
                Demander à apparaître dans le catalogue
              </button>
            </div>
          ) : (
            <p className="muted small">Publiez d'abord le projet.</p>
          )}
          {listing?.accepted ? (
            <>
              <p className="status status--done">{listing.hidden ? "Le projet est accessible, mais l'administrateur du catalogue l'a masqué." : "Le projet est dans le catalogue. Après chaque mise à jour, refaites la demande pour actualiser ses infos."}</p>
              {listing.reader && !listing.hidden ? <LinkTools url={listing.reader} label="du projet dans le lecteur" file={`qrcode-catalogue-${id ?? "projet"}.svg`} /> : null}
            </>
          ) : null}
          {listing && !listing.accepted
            ? listing.problems.map((pb) => (
                <p key={pb} className="status warn small">
                  {pb}
                </p>
              ))
            : null}
        </div>
      ) : null}
      <TargetSections ed={ed} busy={busy} setBusy={setBusy} />
      <div className="modal__actions">
        <HelpLink page="publier" text />
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Fermer
        </button>
      </div>
      <Confirm
        open={askUnpublish}
        title={`Dépublier « ${st.project.name} » ?`}
        message="Ses fichiers sont effacés de la cible et il disparaît de la page de scan. Le projet reste dans l'éditeur : vous pourrez le republier (avec un nouveau lien direct). Pour le masquer sans l'effacer, utilisez l'interrupteur « Publié » de l'accueil."
        confirmLabel="Dépublier"
        danger
        onCancel={() => setAskUnpublish(false)}
        onConfirm={() => void unpublish()}
      />
      <TargetDialog open={settings} onClose={() => setSettings(false)} />
    </Modal>
  );
}
