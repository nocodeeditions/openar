// « Publier » : dépose le projet sur la cible de diffusion (bucket S3 ou FTP, voir « Diffusion »), sans date
// d'expiration. Republier met à jour le même projet ; dépublier le retire de la cible.
// Pas de publication sans le cartel complet (titre, auteurs, année, promo si le thème la demande) et l'accord des auteurs : la fenêtre
// le montre et permet de le compléter (« Infos du projet »).
// - Template avec catalogue (`catalogue` de theme.json, docs/catalogue.md) : chaque publication inscrit le projet au
//   catalogue, sans rien demander. La seule adresse publique est celle du lecteur du template (un seul QR code pour
//   tous les projets du catalogue) ; le lien du projet dans le lecteur et son lien autonome restent en option, sans QR.
// - Sinon : la page de scan de la cible le reconnaît (scènes ancrées sur une image) et le liste dans « World » (scène
//   posée au sol ou au mur), avec un seul lien (et QR code) pour tous les projets ; lien direct en option.

import { BookOpen, CloudUpload, EyeOff, IdCard, Link2, ScanLine } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { cardProblems, missingSentence } from "../core/card.ts";
import { setProjectCard } from "../core/model.ts";
import { type CatalogueAnswer, catalogueReader, catalogueShows } from "../export/catalogue.ts";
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

/** Le projet dans le catalogue du template : réponse à la dernière publication, ou état lu à l'ouverture. */
type Listing = CatalogueAnswer | { accepted: null; shown: boolean | null };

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
  const [listing, setListing] = useState<Listing | null>(null);
  const [reader, setReader] = useState<string | null>(null);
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
  const catalogue = theme.catalogue;
  const catalogueId = pub.catalogue_id;

  // Adresse du lecteur du template, et état du projet dans le catalogue (sans refaire de demande).
  useEffect(() => {
    if (!open || !catalogue) return;
    let live = true;
    void catalogueReader(catalogue).then((r) => live && setReader(r));
    if (id && catalogueId) void catalogueShows(catalogue, catalogueId).then((shown) => live && setListing((l) => l ?? { accepted: null, shown }));
    return () => {
      live = false;
    };
  }, [open, catalogue, id, catalogueId]);

  const setPublished = (sid: string | null, at = "", cid?: string) =>
    ed.update((p) => {
      if (sid) {
        p.publish.server_id = sid;
        p.publish.published_at = at;
        if (cid) p.publish.catalogue_id = cid;
      } else {
        delete p.publish.server_id;
        delete p.publish.published_at;
        delete p.publish.catalogue_id;
      }
    });

  const publish = async () => {
    setError("");
    setResult(null);
    setListing(null);
    try {
      await prepareTargets(ed, setBusy);
      const thumb = await projectCover(ed.get().project, ed.store, snapshot);
      const r = await publishProject(target, { project: ed.get().project, store: ed.store, assetUrl: ed.assetUrl, thumb, source: ed.store.key, catalogue, onStep: setBusy });
      setPublished(r.id, r.updatedAt, r.listing?.accepted ? r.listing.id : undefined);
      await ed.saveNow();
      setResult(r);
      setListing(r.listing);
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
    setBusy("Retrait de la cible de diffusion…");
    try {
      await removeProject(target, sid, catalogue);
      setPublished(null);
      setListing(null);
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
        {catalogue
          ? `Le projet est déposé sur votre hébergement, puis inscrit au catalogue ${theme.label}. Dans le lecteur ${theme.label}, ses scènes ancrées sur une image apparaissent quand on vise l'image, et le projet figure dans la liste « World » s'il a une scène posée au sol ou au mur.`
          : "Le projet est déposé sur la cible de diffusion. La page de scan le reconnaît : ses scènes ancrées sur une image apparaissent quand on vise l'image, et le projet figure dans la liste « World » s'il a une scène posée au sol ou au mur."}
      </p>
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
            En ligne. {result.images ? `${result.images} image(s) repère(s) reconnue(s) par ${catalogue ? "le lecteur" : "la page de scan"}` : "Aucune scène ancrée sur une image"}
            {result.world ? " ; visible dans la liste « World »." : "."}
          </p>
          {result.warnings.map((w) => (
            <p key={w} className="status warn small">
              {w}
            </p>
          ))}
        </div>
      ) : null}
      {catalogue ? (
        <CatalogueBlock label={theme.label} reader={reader} listing={id ? listing : null} published={id !== undefined} readerLink={reader && catalogueId ? `${reader}?p=${catalogueId}` : ""} link={link} busy={busy !== null} />
      ) : (
        <>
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
        </>
      )}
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
        message={`Ses fichiers sont effacés de la cible et il disparaît ${catalogue ? `du catalogue et du lecteur ${theme.label}` : "de la page de scan"}. Le projet reste dans l'éditeur : vous pourrez le republier (avec un nouveau lien direct). Pour le masquer sans l'effacer, utilisez l'interrupteur « Publié » de l'accueil.`}
        confirmLabel="Dépublier"
        danger
        onCancel={() => setAskUnpublish(false)}
        onConfirm={() => void unpublish()}
      />
      <TargetDialog open={settings} onClose={() => setSettings(false)} />
    </Modal>
  );
}

/**
 * Template avec catalogue : l'état du projet dans le catalogue, le lecteur du template (seule adresse publique, seul
 * QR code), et les liens directs du projet en option, sans QR code.
 */
function CatalogueBlock({ label, reader, listing, published, readerLink, link, busy }: { label: string; reader: string | null; listing: Listing | null; published: boolean; readerLink: string; link: string; busy: boolean }) {
  const [open, setOpen] = useState(false);
  let status: ReactNode = null;
  if (!published) status = <p className="muted small">Une fois publié, le projet sera accessible dans le catalogue du lecteur {label}.</p>;
  else if (busy) status = null;
  else if (listing?.accepted === true)
    status = listing.hidden ? (
      <p className="status warn small">Le projet est en ligne, mais l'administrateur du catalogue l'a masqué : il n'apparaît pas dans le lecteur {label}.</p>
    ) : (
      <p className="status status--done">Ce projet est accessible dans le catalogue du lecteur {label}.</p>
    );
  else if (listing?.accepted === false)
    status = (
      <>
        <p className="status warn small">Le projet est en ligne, mais pas encore dans le catalogue du lecteur {label} :</p>
        {listing.problems.map((pb) => (
          <p key={pb} className="status warn small">
            {pb}
          </p>
        ))}
        <p className="muted small">Corrigez ce qui manque, puis cliquez sur « Mettre à jour ».</p>
      </>
    );
  else if (listing?.shown === true) status = <p className="status status--done">Ce projet est accessible dans le catalogue du lecteur {label}.</p>;
  else if (listing?.shown === false) status = <p className="status warn small">Ce projet n'est plus dans le catalogue du lecteur {label} (masqué, ou plus accessible) : cliquez sur « Mettre à jour » pour l'y remettre.</p>;
  else if (listing?.shown === null) status = <p className="muted small">Le catalogue ne répond pas : impossible de vérifier l'état du projet pour l'instant.</p>;
  else status = <p className="muted small">Cliquez sur « Mettre à jour » pour inscrire ce projet au catalogue du lecteur {label}.</p>;

  return (
    <div className="publish-link stack">
      <p className="small">
        <BookOpen size={14} /> Lecteur {label} : un seul lien et un seul QR code pour tous les projets du catalogue. On vise n'importe quelle image, ou on choisit un projet dans la liste « World ».
      </p>
      {status}
      {reader ? <LinkTools url={reader} label={`du lecteur ${label}`} file={`qrcode-lecteur-${label.toLowerCase()}.svg`} /> : <p className="muted small">Adresse du lecteur indisponible pour l'instant (le catalogue ne répond pas).</p>}
      {link ? (
        <div>
          <button type="button" className="fold__head small" aria-expanded={open} onClick={() => setOpen(!open)}>
            <Link2 size={14} /> Liens directs vers ce projet (option)
          </button>
          {open ? (
            <div className="stack">
              {readerLink ? (
                <>
                  <p className="muted small">Ce projet seul, dans le lecteur {label} :</p>
                  <LinkTools url={readerLink} label="de ce projet dans le lecteur" withQr={false} />
                </>
              ) : null}
              <p className="muted small">Lien autonome, sans le lecteur ni le catalogue :</p>
              <LinkTools url={link} label="autonome de ce projet" withQr={false} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
