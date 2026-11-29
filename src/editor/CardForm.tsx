// Champs du cartel (card.ts) : titre, projet personnel ou de groupe, auteurs (8 au plus, chacun avec son Instagram),
// année, promo (si le thème la demande), site web, description, crédits, miniature (vue 3D, image cible ou image importée ; 4:3 ou carrée)
// et accord de publication. Utilisés par « Nouveau projet » et « Modifier le projet » (accueil) et par la fenêtre
// Publier. Le formulaire travaille sur un brouillon en texte ; draftToCard() le nettoie au moment d'enregistrer.

import { ImagePlus, Plus, Trash } from "lucide-react";
import { useEffect, useState } from "react";
import {
  CREDITS_MAX,
  cardProblems,
  cleanInstagram,
  cleanWebsite,
  type CoverShape,
  type CoverSource,
  DESCRIPTION_MAX,
  isPromo,
  MAX_AUTHORS,
  NAME_MAX,
  type ProjectCard,
  type Promo,
  PROMOS,
  yearOk,
} from "../core/card.ts";
import "./card-form.css";
import { Field, Segmented, Select, Toggle } from "./ui.tsx";

export interface CardDraft {
  name: string;
  group: boolean;
  authors: { name: string; instagram: string }[];
  year: string;
  promo: Promo | "";
  website: string;
  description: string;
  credits: string;
  consent: boolean;
  coverSource: CoverSource;
  coverShape: CoverShape;
  /** Image choisie pour la miniature, pas encore enregistrée (null : garder celle du projet). */
  coverBlob: Blob | null;
  /** Le projet a déjà une miniature importée (miniature.jpg). */
  coverSaved: boolean;
}

/** Ce que le formulaire sait du projet pour la miniature : a-t-il une image cible, et comment lire les images. */
export interface CoverContext {
  hasTarget: boolean;
  load: (source: "target" | "image") => Promise<Blob | null>;
}

const thisYear = (): string => String(new Date().getFullYear());

/** Brouillon à partir d'un projet (un ancien projet sans cartel reprend son auteur). */
export function draftFrom(name: string, card: ProjectCard | undefined, author = "", hasTarget = false): CardDraft {
  const saved = card?.cover?.source;
  const coverSource: CoverSource = saved === "target" && !hasTarget ? "auto" : (saved ?? (hasTarget ? "target" : "auto"));
  const authors = card?.authors.length ? card.authors.map((a) => ({ name: a.name, instagram: a.instagram ? `@${a.instagram}` : "" })) : [{ name: author, instagram: "" }];
  return {
    name,
    group: card?.group ?? false,
    authors,
    year: card?.year !== undefined ? String(card.year) : thisYear(),
    promo: card?.promo ?? "",
    website: card?.website ?? "",
    description: card?.description ?? "",
    credits: card?.credits ?? "",
    consent: card?.consent === true,
    coverSource,
    coverShape: card?.cover?.shape ?? "landscape",
    coverBlob: null,
    coverSaved: saved === "image",
  };
}

/** Cartel nettoyé à enregistrer (les champs vides ou invalides sont laissés de côté). */
export function draftToCard(d: CardDraft): ProjectCard {
  const authors = d.authors
    .map((a) => ({ name: a.name.trim().replace(/\s+/g, " ").slice(0, NAME_MAX), instagram: cleanInstagram(a.instagram) }))
    .filter((a) => a.name)
    .slice(0, d.group ? MAX_AUTHORS : 1)
    .map((a) => (a.instagram ? a : { name: a.name }));
  const card: ProjectCard = { group: d.group, authors };
  const year = Number(d.year.trim());
  if (d.year.trim() && yearOk(year)) card.year = year;
  if (d.promo) card.promo = d.promo;
  const website = cleanWebsite(d.website);
  if (website) card.website = website;
  const description = d.description.trim().slice(0, DESCRIPTION_MAX);
  if (description) card.description = description;
  const credits = d.credits.trim().slice(0, CREDITS_MAX);
  if (credits) card.credits = credits;
  if (d.consent) card.consent = true;
  card.cover = { source: d.coverSource, shape: d.coverShape };
  return card;
}

/** Ce qui manque ou est mal écrit (vide : on peut enregistrer, ou publier si `publish`). */
export function draftProblems(d: CardDraft, opts: { promo: boolean; publish: boolean }): string[] {
  const out = cardProblems(d.name, draftToCard(d), opts);
  if (d.year.trim() && !yearOk(Number(d.year.trim()))) out.push("une année valide (4 chiffres)");
  if (d.authors.some((a) => a.instagram.trim() && !cleanInstagram(a.instagram))) out.push("un pseudo Instagram valide");
  if (cleanWebsite(d.website) === null) out.push("une adresse de site web valide (https)");
  if (d.coverSource === "image" && !d.coverBlob && !d.coverSaved) out.push("une image pour la miniature");
  return out;
}

/** Aperçu de la miniature, recadrée comme elle sera publiée (4:3 ou carrée). */
function CoverPreview({ draft, context }: { draft: CardDraft; context?: CoverContext }) {
  const [url, setUrl] = useState("");
  const { coverSource: source, coverBlob: blob } = draft;
  useEffect(() => {
    let live = true;
    let made = "";
    const load = source === "auto" ? Promise.resolve(null) : blob && source === "image" ? Promise.resolve(blob) : (context?.load(source) ?? Promise.resolve(null));
    load.then(
      (b) => {
        if (!live) return;
        made = b ? URL.createObjectURL(b) : "";
        setUrl(made);
      },
      () => {
        if (live) setUrl("");
      },
    );
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [source, blob, context]);
  const shape = draft.coverShape === "square" ? " is-square" : "";
  if (source === "auto") return <p className={`card-form__preview card-form__preview--empty${shape}`}>Capture de la vue 3D, prise à la publication</p>;
  return url ? <img className={`card-form__preview${shape}`} src={url} alt="Aperçu de la miniature" /> : <p className={`card-form__preview card-form__preview--empty${shape}`}>{source === "image" ? "Aucune image choisie" : "Image cible introuvable"}</p>;
}

export function CardForm({ value, onChange, promo, cover }: { value: CardDraft; onChange: (d: CardDraft) => void; promo: boolean; cover?: CoverContext }) {
  const set = (patch: Partial<CardDraft>) => onChange({ ...value, ...patch });
  const setAuthor = (i: number, patch: Partial<CardDraft["authors"][number]>) => set({ authors: value.authors.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const authors = value.group ? value.authors : value.authors.slice(0, 1);
  return (
    <div className="card-form">
      <Field label="Titre du projet *">
        <input className="input" value={value.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <Segmented
        value={value.group ? "group" : "solo"}
        options={[
          { value: "solo", label: "Projet personnel" },
          { value: "group", label: "Projet de groupe" },
        ]}
        onChange={(v) => set({ group: v === "group", authors: v === "group" ? value.authors : value.authors.slice(0, 1) })}
      />
      <fieldset className="card-form__authors">
        <legend className="field__label">{value.group ? `Auteurs * (${MAX_AUTHORS} au plus)` : "Auteur *"}</legend>
        {authors.map((a, i) => (
          <div key={i} className="card-form__author">
            <input className="input" value={a.name} maxLength={NAME_MAX} autoComplete={i === 0 ? "name" : "off"} placeholder="Prénom Nom" aria-label={`Nom de l'auteur ${i + 1}`} onChange={(e) => setAuthor(i, { name: e.target.value })} />
            <input className="input" value={a.instagram} maxLength={60} spellCheck={false} placeholder="@pseudo Instagram (facultatif)" aria-label={`Pseudo Instagram de l'auteur ${i + 1}`} onChange={(e) => setAuthor(i, { instagram: e.target.value })} />
            {value.group && authors.length > 1 ? (
              <button type="button" className="icon-btn" aria-label={`Retirer l'auteur ${i + 1}`} title="Retirer cet auteur" onClick={() => set({ authors: value.authors.filter((_, j) => j !== i) })}>
                <Trash size={16} />
              </button>
            ) : null}
          </div>
        ))}
        {value.group && authors.length < MAX_AUTHORS ? (
          <button type="button" className="btn btn--ghost card-form__add" onClick={() => set({ authors: [...authors, { name: "", instagram: "" }] })}>
            <Plus size={16} /> Ajouter un auteur
          </button>
        ) : null}
      </fieldset>
      <div className="card-form__pair">
        <Field label="Année *">
          <input className="input" value={value.year} inputMode="numeric" maxLength={4} placeholder={thisYear()} onChange={(e) => set({ year: e.target.value.replace(/\D/g, "") })} />
        </Field>
        {promo ? (
          <Field label="Profil *">
            <Select<Promo | ""> value={value.promo} options={[{ value: "", label: "Choisir…" }, ...PROMOS.map((p) => ({ value: p, label: p }))]} onChange={(v) => set({ promo: isPromo(v) ? v : "" })} />
          </Field>
        ) : null}
      </div>
      <Field label="Site web" hint="Facultatif. Adresse en https.">
        <input className="input" type="url" value={value.website} spellCheck={false} placeholder="https://…" onChange={(e) => set({ website: e.target.value })} />
      </Field>
      <Field label="Description" hint={`Facultatif. Quelques phrases sur le projet (${value.description.length} / ${DESCRIPTION_MAX}).`}>
        <textarea className="input card-form__text" rows={3} value={value.description} maxLength={DESCRIPTION_MAX} onChange={(e) => set({ description: e.target.value })} />
      </Field>
      <Field label="Crédits" hint="Facultatif. Musiques, modèles 3D, images d'autres auteurs : citez-les ici.">
        <textarea className="input card-form__text" rows={2} value={value.credits} maxLength={CREDITS_MAX} onChange={(e) => set({ credits: e.target.value })} />
      </Field>
      <fieldset className="card-form__cover">
        <legend className="field__label">Miniature</legend>
        <Segmented
          value={value.coverSource}
          options={[
            { value: "auto", label: "Vue 3D" },
            ...(cover?.hasTarget ? [{ value: "target" as const, label: "Image cible" }] : []),
            { value: "image", label: "Image importée" },
          ]}
          onChange={(v) => set({ coverSource: v })}
        />
        <Segmented
          value={value.coverShape}
          options={[
            { value: "landscape", label: "4:3" },
            { value: "square", label: "Carrée" },
          ]}
          onChange={(v) => set({ coverShape: v })}
        />
        <div className="card-form__cover-row">
          <CoverPreview draft={value} context={cover} />
          {value.coverSource === "image" ? (
            <label className="btn btn--ghost card-form__file">
              <ImagePlus size={16} /> {value.coverBlob || value.coverSaved ? "Changer d'image…" : "Choisir une image…"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) set({ coverBlob: f });
                  e.target.value = "";
                }}
              />
            </label>
          ) : null}
        </div>
        <span className="field__hint">Elle présente le projet dans la liste « World », le cartel, l'annuaire et l'aperçu des liens partagés. Recadrée au centre. L'image doit être la vôtre ou libre de droits.</span>
      </fieldset>
      <Toggle checked={value.consent} onChange={(c) => set({ consent: c })} label="J'accepte que ces informations et la miniature soient publiées avec le projet (obligatoire pour publier)." />
      <p className="muted small">* obligatoire. Ces informations forment le cartel du projet : le visiteur les lit en touchant le bouton « i » du lecteur.</p>
    </div>
  );
}
