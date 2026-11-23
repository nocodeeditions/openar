// « Publier » : dépose le projet sur la cible de diffusion (bucket S3 ou FTP, voir « Diffusion »), sans date
// d'expiration. La page de scan de la cible le reconnaît (scènes ancrées sur une image) et le liste dans « World »
// (scène posée au sol ou au mur). Republier met à jour le même projet ; dépublier le retire de la cible. La page de
// scan a un seul lien (et QR code) pour tous les projets ; un lien direct vers le projet existe en option.
// Pas de publication sans le cartel complet (titre, auteurs, année, promo en AiR) et l'accord des auteurs : la fenêtre
// le montre et permet de le compléter (« Infos du projet »).

import { CloudUpload, Copy, Download, EyeOff, IdCard, Link2, QrCode, ScanLine } from "lucide-react";
import QRCode from "qrcode";
import { useMemo, useState } from "react";
import { cardProblems, missingSentence } from "../core/card.ts";
import { setProjectCard } from "../core/model.ts";
import { publishProject, removeProject } from "../export/publish.ts";
import { publicBase, targetProblem } from "../export/target.ts";
import { download } from "../export/webar.ts";
import { HelpLink } from "../help/HelpDialog.tsx";
import { TEMPLATE } from "../theme.ts";
import { type CardDraft, CardForm, draftFrom, draftProblems, draftToCard } from "./CardForm.tsx";
import { coverContext, coverToSave, projectCover } from "./cover.ts";
import { prepareTargets } from "./prepare.ts";
import { type Editor, useEditor } from "./state.ts";
import { TargetDialog, TargetSummary, useTarget } from "./TargetDialog.tsx";
import { Confirm, Modal } from "./ui.tsx";

interface Result {
  images: number;
  world: boolean;
  warnings: string[];
}

/** Télécharge le QR code d'une adresse en SVG (vectoriel : net à toutes les tailles, pour l'impression). */
export async function downloadQrSvg(url: string, file: string): Promise<void> {
  const svg = await QRCode.toString(url, { type: "svg", margin: 1 });
  download(new Blob([svg], { type: "image/svg+xml" }), file);
}

/** Lien à ouvrir, copier, montrer en QR code ou télécharger en QR code SVG (`file` : nom du fichier). */
export function LinkTools({ url, label, file = "qrcode.svg" }: { url: string; label: string; file?: string }) {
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
        <button type="button" className="icon-btn" aria-label={`Télécharger le QR code ${label} (SVG)`} title="Télécharger le QR code (SVG)" onClick={() => void downloadQrSvg(url, file)}>
          <Download size={16} />
        </button>
      </div>
      {qr ? <img className="publish-link__qr" src={qr} alt={`QR code vers ${url}`} width={180} height={180} /> : null}
    </>
  );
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
  const base = publicBase(target);
  const ready = targetProblem(target) === "";
  const air = (st.project.template ?? TEMPLATE.id) === "air";
  const missing = cardProblems(st.project.name, st.project.card, { air, publish: true });
  /** Infos du projet (cartel) en cours de modification ; null : repliées. */
  const [cardDraft, setCardDraft] = useState<CardDraft | null>(null);
  const cover = useMemo(() => coverContext(st.project, ed.store), [st.project, ed.store]);
  const openCard = () => setCardDraft(draftFrom(st.project.name, st.project.card, st.project.author, cover.hasTarget));
  const saveCard = async () => {
    const d = cardDraft;
    if (!d || draftProblems(d, { air, publish: false }).length) return;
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
      <TargetSummary t={target} onSettings={() => setSettings(true)} />
      <div className="publish-link">
        <button type="button" className="fold__head small" aria-expanded={cardDraft !== null} onClick={() => (cardDraft ? setCardDraft(null) : openCard())}>
          <IdCard size={14} /> Infos du projet (cartel)
        </button>
        {missing.length && !cardDraft ? <p className="status warn small">Pour publier : {missingSentence(missing).replace(/^I/, "i")} Ouvrez « Infos du projet » ci-dessus.</p> : null}
        {cardDraft ? (
          <div className="stack">
            <CardForm value={cardDraft} onChange={setCardDraft} air={air} cover={cover} />
            {draftProblems(cardDraft, { air, publish: true }).length ? <p className="status warn small">{missingSentence(draftProblems(cardDraft, { air, publish: true }))}</p> : null}
            <div className="row row--wrap">
              <button type="button" className="btn btn--ghost" onClick={() => setCardDraft(null)}>
                Annuler
              </button>
              <button type="button" className="btn btn--primary" disabled={draftProblems(cardDraft, { air, publish: false }).length > 0} onClick={() => void saveCard()}>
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
