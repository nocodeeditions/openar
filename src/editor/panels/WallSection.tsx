// Propriétés d'un mur de phrases : disposition, phrases saisies, source de données en direct, police et mise en forme.
// Mur réglé par un plugin (`provider`) : ni phrases saisies ni source, les phrases viennent seulement de sa source.

import { useState } from "react";
import { WALL_LAYOUT_LABEL, WALL_LAYOUTS, WALL_LIMITS, WALL_TYPED_MAX, type SceneNode, type WallSettings } from "../../core/model.ts";
import { type Editor, useEditor } from "../state.ts";
import { Field, NumberInput, Select, TextInput, Toggle } from "../ui.tsx";

/** Phrases saisies, une par ligne ; enregistrées à la sortie du champ. */
function PhrasesInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const text = value.join("\n");
  const [draft, setDraft] = useState(text);
  const [prev, setPrev] = useState(text);
  if (prev !== text) {
    setPrev(text);
    setDraft(text);
  }
  return (
    <textarea
      className="input"
      style={{ resize: "vertical", font: "inherit", lineHeight: 1.45 }}
      rows={5}
      value={draft}
      spellCheck
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const lines = draft
          .split("\n")
          .map((l) => l.trim())
          .filter((l) => l !== "")
          .slice(0, WALL_TYPED_MAX);
        if (lines.join("\n") !== text) onChange(lines);
      }}
    />
  );
}

export function WallSection({ ed, n, wall }: { ed: Editor; n: SceneNode; wall: WallSettings }) {
  const set = (fn: (w: WallSettings) => void, merge?: string) =>
    ed.update(
      (_p, s) => {
        const x = s.nodes.find((y) => y.id === n.id);
        if (x && "Wall" in x.kind) fn(x.kind.Wall);
      },
      merge && `wall-${merge}:${n.id}`,
    );
  return (
    <>
      <h3 className="section-title">Mur de phrases</h3>
      <Field label="Disposition">
        <Select value={wall.layout} options={WALL_LAYOUTS.map((l) => ({ value: l, label: WALL_LAYOUT_LABEL[l] }))} onChange={(v) => set((w) => (w.layout = v))} />
      </Field>
      {wall.provider ? (
        <p className="muted small">
          Phrases importées en direct depuis {wall.provider} : elles ne se saisissent pas ici. Les nouvelles phrases apparaissent sans republier le projet.
        </p>
      ) : (
        <>
          <Field label="Phrases (une par ligne)" hint={wall.source ? "Affichées tant que la source ne répond pas (dans l'éditeur, par exemple)." : "Les mots en CAPITALES sont inversés si l'option est cochée plus bas."}>
            <PhrasesInput value={wall.texts} onChange={(v) => set((w) => (w.texts = v))} />
          </Field>

          <h3 className="section-title">Source de données</h3>
          <Field label="Adresse de la liste (JSON)" hint="Une liste de phrases, ou d'objets qui en contiennent. Adresse complète, ou /chemin sur le site qui publie l'expérience.">
            <TextInput value={wall.source} placeholder="https://… ou /api/…" maxLength={500} onChange={(v) => set((w) => (w.source = v.trim()))} />
          </Field>
          {wall.source ? (
            <>
              <Field label="Champ du texte" hint="Dans chaque objet de la liste, par exemple « inputText ». Vide : le premier texte trouvé.">
                <TextInput value={wall.field} placeholder="inputText" maxLength={80} onChange={(v) => set((w) => (w.field = v.trim()))} />
              </Field>
              {wall.layout === "Orb" ? (
                <Field label="Champ de la catégorie" hint="Orbe : chaque catégorie (valeur de ce champ) a son territoire coloré, qui grandit avec son nombre de phrases. Vide : une seule catégorie.">
                  <TextInput value={wall.group} placeholder="script" maxLength={80} onChange={(v) => set((w) => (w.group = v.trim()))} />
                </Field>
              ) : null}
              <Field label="Mises à jour en direct (adresse SSE)" hint="Facultatif : à chaque événement, la liste est relue et le mur change aussitôt.">
                <TextInput value={wall.live} placeholder="/api/events" maxLength={500} onChange={(v) => set((w) => (w.live = v.trim()))} />
              </Field>
              {wall.live ? (
                <Field label="Événements (séparés par des virgules)" hint="Vide : les messages sans nom.">
                  <TextInput
                    value={wall.events.join(", ")}
                    placeholder="new-punchline, update-punchline"
                    maxLength={300}
                    onChange={(v) =>
                      set(
                        (w) =>
                          (w.events = v
                            .split(",")
                            .map((e) => e.trim())
                            .filter((e) => e !== "")
                            .slice(0, 10)),
                      )
                    }
                  />
                </Field>
              ) : null}
              <Field label="Relire la liste toutes les" hint="0 : jamais (le flux d'événements suffit).">
                <NumberInput value={wall.refresh} min={WALL_LIMITS.refresh[0]} max={WALL_LIMITS.refresh[1]} step={10} digits={0} unit="s" onChange={(v) => set((w) => (w.refresh = Math.round(v)), "refresh")} />
              </Field>
              <p className="muted small">Dans l'éditeur, la source doit accepter les demandes venant d'un autre site (CORS) ; sinon, l'éditeur montre les phrases saisies. La page publiée sur le même site que la source les lit toujours.</p>
            </>
          ) : null}
        </>
      )}

      {wall.layout === "Orb" ? (
        <>
          <h3 className="section-title">Orbe</h3>
          <p className="muted small">Les phrases ne s'écrivent pas : chaque catégorie de phrases colore un territoire de la sphère, plus grand quand elle a plus de phrases. Une sphère sombre à l'intérieur et un halo de la couleur dominante l'éclairent ; particules lumineuses (couleurs pleines sur fond clair). Dans la vue 3D du lecteur : fond noir.</p>
          <Field label="Diamètre">
            <NumberInput value={wall.globeDiameter * 100} min={WALL_LIMITS.globeDiameter[0] * 100} max={WALL_LIMITS.globeDiameter[1] * 100} step={10} digits={0} unit="cm" onChange={(v) => set((w) => (w.globeDiameter = v / 100), "globeDiameter")} />
          </Field>
          <Field label="Hauteur au-dessus du sol" hint="Du sol au bas de l'orbe.">
            <NumberInput value={wall.globeLift * 100} min={WALL_LIMITS.globeLift[0] * 100} max={WALL_LIMITS.globeLift[1] * 100} step={10} digits={0} unit="cm" onChange={(v) => set((w) => (w.globeLift = v / 100), "globeLift")} />
          </Field>
          <Field label="Rotation" hint="Tours par minute, autour d'un axe incliné de 23,4° ; 0 : l'orbe ne tourne pas (ses tourbillons bougent toujours).">
            <NumberInput value={wall.globeSpin} min={WALL_LIMITS.globeSpin[0]} max={WALL_LIMITS.globeSpin[1]} step={0.1} digits={1} unit="tr/min" onChange={(v) => set((w) => (w.globeSpin = v), "globeSpin")} />
          </Field>
          <Field label="Densité des particules" hint="2,5 : environ 94 000 particules. Moins dense, plus fluide sur un téléphone modeste : les particules grossissent.">
            <NumberInput value={wall.orbDensity} min={WALL_LIMITS.orbDensity[0]} max={WALL_LIMITS.orbDensity[1]} step={0.25} digits={2} onChange={(v) => set((w) => (w.orbDensity = v), "orbDensity")} />
          </Field>
          <h3 className="section-title">Présence de l'orbe</h3>
          <Field label="Taille des particules" hint="Par rapport à la page Sillages (1 ×). 1,5 × : réglage choisi sur téléphone.">
            <NumberInput value={wall.orbSize} min={WALL_LIMITS.orbSize[0]} max={WALL_LIMITS.orbSize[1]} step={0.1} digits={1} unit="×" onChange={(v) => set((w) => (w.orbSize = v), "orbSize")} />
          </Field>
          <Field label="Opacité des particules">
            <NumberInput value={wall.orbAlpha} min={WALL_LIMITS.orbAlpha[0]} max={WALL_LIMITS.orbAlpha[1]} step={0.1} digits={1} unit="×" onChange={(v) => set((w) => (w.orbAlpha = v), "orbAlpha")} />
          </Field>
          <Field label="Bord renforcé" hint="Les particules vues de biais grossissent : le contour de l'orbe se dessine mieux.">
            <NumberInput value={wall.orbRim} min={WALL_LIMITS.orbRim[0]} max={WALL_LIMITS.orbRim[1]} step={0.1} digits={1} unit="×" onChange={(v) => set((w) => (w.orbRim = v), "orbRim")} />
          </Field>
          <Field label="Sphère sombre intérieure" hint="Un fond sombre au cœur de l'orbe, où les particules brillent ; 0 : aucune.">
            <NumberInput value={wall.orbCore * 100} min={WALL_LIMITS.orbCore[0] * 100} max={WALL_LIMITS.orbCore[1] * 100} step={5} digits={0} unit="%" onChange={(v) => set((w) => (w.orbCore = v / 100), "orbCore")} />
          </Field>
          <Field label="Rayon de la sphère sombre" hint="Part du rayon de l'orbe : en dessous de 100 %, elle ne touche pas le bord.">
            <NumberInput value={wall.orbCoreRadius * 100} min={WALL_LIMITS.orbCoreRadius[0] * 100} max={WALL_LIMITS.orbCoreRadius[1] * 100} step={5} digits={0} unit="%" onChange={(v) => set((w) => (w.orbCoreRadius = v / 100), "orbCoreRadius")} />
          </Field>
          <Field label="Bord adouci de la sphère sombre" hint="Plus haut, elle s'efface plus tôt vers son bord (pas de disque net).">
            <NumberInput value={wall.orbCoreSoft * 100} min={WALL_LIMITS.orbCoreSoft[0] * 100} max={WALL_LIMITS.orbCoreSoft[1] * 100} step={5} digits={0} unit="%" onChange={(v) => set((w) => (w.orbCoreSoft = v / 100), "orbCoreSoft")} />
          </Field>
          <Field label="Halo" hint="Lueur douce de la couleur dominante autour de l'orbe ; 0 : aucun.">
            <NumberInput value={wall.orbHalo * 100} min={WALL_LIMITS.orbHalo[0] * 100} max={WALL_LIMITS.orbHalo[1] * 100} step={5} digits={0} unit="%" onChange={(v) => set((w) => (w.orbHalo = v / 100), "orbHalo")} />
          </Field>
        </>
      ) : (
        <WallLook ed={ed} wall={wall} set={set} />
      )}
      <Field label="Phrases au plus" hint="0 : toutes les phrases, sans limite.">
        <NumberInput value={wall.max} min={WALL_LIMITS.max[0]} max={WALL_LIMITS.max[1]} step={10} digits={0} onChange={(v) => set((w) => (w.max = Math.round(v)), "max")} />
      </Field>
    </>
  );
}

/** Mise en forme des phrases écrites et réglages de leur disposition (tout sauf l'orbe). */
function WallLook({ ed, wall, set }: { ed: Editor; wall: WallSettings; set: (fn: (w: WallSettings) => void, merge?: string) => void }) {
  const st = useEditor(ed);
  const fonts = st.project.assets.filter((a) => a.kind === "Font");
  return (
    <>
      <h3 className="section-title">Mise en forme</h3>
      <Field label="Police" hint={fonts.length ? undefined : "Importez un fichier .otf, .ttf ou .woff2 (panneau Contenu) pour l'utiliser ici."}>
        <Select value={wall.font} options={[{ value: 0, label: "Police de l'appli" }, ...fonts.map((f) => ({ value: f.id, label: f.name }))]} onChange={(v) => set((w) => (w.font = v))} />
      </Field>
      <Toggle label="Capitales en couleurs inversées" checked={wall.knockout} onChange={(v) => set((w) => (w.knockout = v))} />
      <Field label="Défilement" hint="Vitesse par rapport à la taille des lettres : 50, une demi-lettre par seconde ; 0, des phrases fixes. Une phrase courte, sur une bande plus haute, défile plus vite.">
        <NumberInput value={wall.speed} min={WALL_LIMITS.speed[0]} max={WALL_LIMITS.speed[1]} step={5} digits={0} onChange={(v) => set((w) => (w.speed = v), "speed")} />
      </Field>
      {wall.layout === "Globe" ? (
        <>
          <Field label="Diamètre de la sphère" hint="Sphère invisible : les phrases font le tour d'un tropique à l'autre. Leur hauteur s'ajuste pour que toutes y tiennent.">
            <NumberInput value={wall.globeDiameter * 100} min={WALL_LIMITS.globeDiameter[0] * 100} max={WALL_LIMITS.globeDiameter[1] * 100} step={10} digits={0} unit="cm" onChange={(v) => set((w) => (w.globeDiameter = v / 100), "globeDiameter")} />
          </Field>
          <Field label="Hauteur au-dessus du sol" hint="Du sol au bas de la sphère.">
            <NumberInput value={wall.globeLift * 100} min={WALL_LIMITS.globeLift[0] * 100} max={WALL_LIMITS.globeLift[1] * 100} step={10} digits={0} unit="cm" onChange={(v) => set((w) => (w.globeLift = v / 100), "globeLift")} />
          </Field>
          <Field label="Rotation" hint="Tours par minute : 1,2, un tour en 50 secondes ; 0, une sphère fixe.">
            <NumberInput value={wall.globeSpin} min={WALL_LIMITS.globeSpin[0]} max={WALL_LIMITS.globeSpin[1]} step={0.1} digits={1} unit="tr/min" onChange={(v) => set((w) => (w.globeSpin = v), "globeSpin")} />
          </Field>
          <Field label="Brique la plus longue" hint="En hauteurs de phrase. Une phrase plus longue défile dans sa brique ; la plus courte fait 2,5 hauteurs.">
            <NumberInput value={wall.rugMax} min={WALL_LIMITS.rugMax[0]} max={WALL_LIMITS.rugMax[1]} step={0.5} digits={1} onChange={(v) => set((w) => (w.rugMax = v), "rugMax")} />
          </Field>
        </>
      ) : wall.layout === "Tree" ? (
        <>
          <Field label="Forme de l'arbre" hint="Un numéro, une forme (1 à 999). 0 : une forme au hasard à chaque ouverture.">
            <NumberInput value={wall.treeSeed} min={WALL_LIMITS.treeSeed[0]} max={WALL_LIMITS.treeSeed[1]} step={1} digits={0} onChange={(v) => set((w) => (w.treeSeed = Math.round(v)), "treeSeed")} />
          </Field>
          <Field label="Hauteur du texte" hint="Chaque phrase pend en bande verticale, aussi longue qu'elle : les longues s'accrochent plus haut.">
            <NumberInput value={wall.treeLine * 100} min={WALL_LIMITS.treeLine[0] * 100} max={WALL_LIMITS.treeLine[1] * 100} step={0.5} digits={1} unit="cm" onChange={(v) => set((w) => (w.treeLine = v / 100), "treeLine")} />
          </Field>
          <Field label="Phrases trop longues" hint="Pour celles qui toucheraient le sol depuis les branches : une branche maîtresse monte assez haut pour elles, ou elles pendent jusqu'au sol et s'y couchent en boucle.">
            <Select
              value={wall.treeLong}
              options={[
                { value: "Branch", label: "Branche maîtresse" },
                { value: "Ground", label: "Boucle au sol" },
              ]}
              onChange={(v) => set((w) => (w.treeLong = v))}
            />
          </Field>
          <Field label="Rythme" hint="À l'ouverture, les phrases se déroulent une à une, à cet intervalle. Une phrase ajoutée se déroule aussitôt ; une phrase effacée tombe.">
            <NumberInput value={wall.treePace} min={WALL_LIMITS.treePace[0]} max={WALL_LIMITS.treePace[1]} step={0.05} digits={2} unit="s" onChange={(v) => set((w) => (w.treePace = v), "treePace")} />
          </Field>
        </>
      ) : wall.layout === "Rug" ? (
        <>
          <Field label="Largeur du tapis" hint="Les rangées s'ajoutent vers le fond jusqu'à poser toutes les phrases.">
            <NumberInput value={wall.rugWidth * 100} min={WALL_LIMITS.rugWidth[0] * 100} max={WALL_LIMITS.rugWidth[1] * 100} step={50} digits={0} unit="cm" onChange={(v) => set((w) => (w.rugWidth = v / 100), "rugWidth")} />
          </Field>
          <Field label="Hauteur des phrases" hint="La même pour toutes : c'est la profondeur d'une rangée.">
            <NumberInput value={wall.rugRow * 100} min={WALL_LIMITS.rugRow[0] * 100} max={WALL_LIMITS.rugRow[1] * 100} step={1} digits={0} unit="cm" onChange={(v) => set((w) => (w.rugRow = v / 100), "rugRow")} />
          </Field>
          <Field label="Brique la plus longue" hint="En hauteurs de phrase. Une phrase plus longue défile dans sa brique ; la plus courte fait 2,5 hauteurs.">
            <NumberInput value={wall.rugMax} min={WALL_LIMITS.rugMax[0]} max={WALL_LIMITS.rugMax[1]} step={0.5} digits={1} onChange={(v) => set((w) => (w.rugMax = v), "rugMax")} />
          </Field>
          <Field label="Bords irréguliers" hint="Début et fin de chaque rangée décalés au hasard, jusqu'à cette distance.">
            <NumberInput value={wall.rugEdge * 100} min={WALL_LIMITS.rugEdge[0] * 100} max={WALL_LIMITS.rugEdge[1] * 100} step={10} digits={0} unit="cm" onChange={(v) => set((w) => (w.rugEdge = v / 100), "rugEdge")} />
          </Field>
        </>
      ) : (
        <>
          {wall.layout === "Cube" ? (
            <>
              <Field label="Hauteur des tours" hint="Les phrases qui y tiennent, ajustées pour l'atteindre pile. Avec 4 tours d'1 m à 1 m du centre, 3 m font un cube.">
                <NumberInput value={wall.cubeHeight * 100} min={WALL_LIMITS.cubeHeight[0] * 100} max={WALL_LIMITS.cubeHeight[1] * 100} step={10} digits={0} unit="cm" onChange={(v) => set((w) => (w.cubeHeight = v / 100), "cubeHeight")} />
              </Field>
              <Field label="Durée d'une sélection" hint="Puis une autre sélection de phrases, celles pas encore montrées d'abord. Une phrase ajoutée entre aussitôt.">
                <NumberInput value={wall.cubeHold} min={WALL_LIMITS.cubeHold[0]} max={WALL_LIMITS.cubeHold[1]} step={5} digits={0} unit="s" onChange={(v) => set((w) => (w.cubeHold = Math.round(v)), "cubeHold")} />
              </Field>
            </>
          ) : null}
          <Field label="Nombre de tours">
            <NumberInput value={wall.towers} min={WALL_LIMITS.towers[0]} max={WALL_LIMITS.towers[1]} step={1} digits={0} onChange={(v) => set((w) => (w.towers = Math.round(v)), "towers")} />
          </Field>
          <Field label="Écart entre le centre et les tours">
            <NumberInput value={wall.spacing * 100} min={WALL_LIMITS.spacing[0] * 100} max={WALL_LIMITS.spacing[1] * 100} step={10} digits={0} unit="cm" onChange={(v) => set((w) => (w.spacing = v / 100), "spacing")} />
          </Field>
          <Field label="Largeur d'une tour">
            <NumberInput value={wall.width * 100} min={WALL_LIMITS.width[0] * 100} max={WALL_LIMITS.width[1] * 100} step={10} digits={0} unit="cm" onChange={(v) => set((w) => (w.width = v / 100), "width")} />
          </Field>
        </>
      )}
    </>
  );
}
