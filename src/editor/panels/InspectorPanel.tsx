// Panneau « Propriétés » : la scène (ancrage) ou l'objet sélectionné (position, rotation, taille, couleur).

import { ArrowDownToLine, Copy, ImageUp, LocateFixed, Lock, LockOpen, MapPin, Trash, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { assetLabel } from "../../core/asset-label.ts";
import { DIRECTIONS, direction, formatDistance } from "../../core/geo.ts";
import { ANCHOR_LABEL, ANCHORS, findAsset, geoHeading, geoRadius, isAnimatable, isFixedView, newId, nodeAssetId, type SceneNode, type Vec3 } from "../../core/model.ts";
import { HelpLink } from "../../help/HelpDialog.tsx";
import { SCALE_LOCK, usePref } from "../prefs.ts";
import { type Editor, useEditor } from "../state.ts";
import { Confirm, Field, NumberInput, Select, TextInput, Toggle, Vec3Input } from "../ui.tsx";
import { WallSection } from "./WallSection.tsx";

const hex = (c: readonly [number, number, number]) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
const fromHex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/**
 * Nouvelle échelle depuis les champs L/H/P (en %). Cadenas fermé : la valeur modifiée donne le rapport, appliqué aux
 * trois dimensions (les proportions restent).
 */
function scaleFrom(old: Vec3, pct: readonly [number, number, number], lock: boolean): Vec3 {
  const next: Vec3 = [Math.max(1, pct[0]) / 100, Math.max(1, pct[1]) / 100, Math.max(1, pct[2]) / 100];
  if (!lock) return next;
  const i = ([0, 1, 2] as const).find((k) => Math.abs(next[k] - old[k]) > 1e-9);
  if (i === undefined) return next;
  const k = next[i] / Math.max(old[i], 1e-4);
  return [Math.max(0.01, old[0] * k), Math.max(0.01, old[1] * k), Math.max(0.01, old[2] * k)];
}

export function InspectorPanel({ ed }: { ed: Editor }) {
  const st = useEditor(ed);
  const n = ed.selected;
  return <div className="panel-scroll">{n ? <NodeInspector ed={ed} n={n} /> : <SceneInspector ed={ed} key={st.sceneId} />}</div>;
}

function SceneInspector({ ed }: { ed: Editor }) {
  const st = useEditor(ed);
  const scene = ed.scene;
  const nodeCount = st.project.scenes.reduce((s, x) => s + x.nodes.length, 0);
  const behCount = st.project.scenes.reduce((s, x) => s + x.behaviors.length, 0);
  return (
    <>
      <h3 className="section-title section-title--help">
        Scène <HelpLink page="scenes" />
      </h3>
      <Field label="Nom">
        <TextInput value={scene.name} maxLength={40} onChange={(v) => ed.update((_p, s) => void (s.name = v || s.name))} />
      </Field>
      <Field label="Ancrage" hint="Où la scène apparaît dans le monde réel.">
        <div className="radios">
          {ANCHORS.map((a) => (
            <label key={a} className="radio">
              <input type="radio" name="anchor" checked={scene.anchor === a} onChange={() => ed.update((_p, s) => void (s.anchor = a))} />
              <span>{ANCHOR_LABEL[a]}</span>
            </label>
          ))}
        </div>
      </Field>
      {scene.anchor === "Image" ? <ImageAnchor ed={ed} /> : <ViewChoice ed={ed} />}
      {scene.anchor === "Geo" ? <GeoAnchor ed={ed} /> : null}
      <h3 className="section-title">Projet</h3>
      <Field label="Nom du projet">
        <TextInput value={st.project.name} maxLength={60} onChange={(v) => ed.update((p) => void (p.name = v || p.name))} />
      </Field>
      <PhotoFields ed={ed} />
      <ViewerFields ed={ed} />
      <p className="muted small">
        {nodeCount} objet(s) · {behCount} comportement(s) · {st.project.scenes.length} scène(s) · {st.project.assets.length} fichier(s)
      </p>
      <p className="muted small">Sélectionnez un objet dans la vue pour modifier ses propriétés et ses comportements.</p>
    </>
  );
}

/** Photos prises dans le lecteur : carrées ou au format de l'écran, et publication sur un site (posée par un plugin). */
function PhotoFields({ ed }: { ed: Editor }) {
  const st = useEditor(ed);
  const photos = st.project.photos;
  const set = (fn: (ph: NonNullable<typeof photos>) => void) =>
    ed.update((p) => {
      const ph = { ...p.photos };
      fn(ph);
      if (ph.square || ph.post) p.photos = ph;
      else delete p.photos;
    });
  return (
    <Field
      label="Photos du visiteur"
      hint={photos?.square ? "Carrées : le centre de l'écran, 3024 × 3024 pixels. Les vidéos gardent le format de l'écran." : "Au format de l'écran du téléphone."}
    >
      <Toggle label="Photos carrées" checked={photos?.square === true} onChange={(v) => set((ph) => (v ? (ph.square = true) : delete ph.square))} />
      {photos?.post ? (
        <>
          <p className="muted small">Après une photo, le visiteur peut la publier sur {photos.post.name}, avec un pseudo et sa position s'il l'accepte.</p>
          <button type="button" className="btn btn--ghost btn--small" onClick={() => set((ph) => delete ph.post)}>
            Ne plus proposer de publier
          </button>
        </>
      ) : null}
    </Field>
  );
}

/** Lecteur : menu des scènes (changer sans quitter la réalité augmentée) et bouton de retour vers un site. */
function ViewerFields({ ed }: { ed: Editor }) {
  const st = useEditor(ed);
  const v = st.project.viewer;
  const set = (fn: (x: NonNullable<typeof v>) => void) =>
    ed.update((p) => {
      const x = { ...p.viewer };
      fn(x);
      if (x.scenes || x.back) p.viewer = x;
      else delete p.viewer;
    });
  // Gardée seulement complète (https://…) ; effacée, le bouton disparaît. Le champ garde la saisie en cours.
  const saveUrl = (u: string) => {
    const ok = /^https:\/\/[^\s/]+(\/\S*)?$/.test(u.trim());
    set((x) => {
      if (ok) x.back = { url: u.trim(), label: x.back?.label ?? new URL(u.trim()).hostname };
      else if (!u.trim()) delete x.back;
    });
  };
  return (
    <>
      <Field label="Lecteur" hint={st.project.scenes.length < 2 ? "Le menu apparaît quand le projet a plusieurs scènes." : "Le visiteur passe d'une scène à l'autre sans quitter la réalité augmentée : la scène reste posée. Une adresse du lecteur finie par &scene=2 ouvre directement la 2e scène."}>
        <Toggle label="Menu des scènes" checked={v?.scenes === true} onChange={(on) => set((x) => (on ? (x.scenes = true) : delete x.scenes))} />
      </Field>
      <Field label="Bouton de retour" hint="Adresse complète en https://. Un bouton « ‹ nom » en haut du lecteur y ramène, dans le même onglet.">
        <TextInput value={v?.back?.url ?? ""} placeholder="https://…" onChange={saveUrl} />
      </Field>
      {v?.back ? (
        <Field label="Texte du bouton">
          <TextInput value={v.back.label} maxLength={30} onChange={(t) => set((x) => x.back && (x.back = { ...x.back, label: t || x.back.label }))} />
        </Field>
      ) : null}
    </>
  );
}

/** Scène au sol, au mur ou géolocalisée : le visiteur tourne autour (suivi du sol) ou regarde depuis sa place. */
function ViewChoice({ ed }: { ed: Editor }) {
  const st = useEditor(ed);
  const fixed = isFixedView(ed.scene);
  // Le lecteur choisit le mode une fois, sur la scène où commence la visite (la première au sol, au mur ou géolocalisée).
  const first = st.project.scenes.find((s) => s.anchor !== "Image");
  const set = (v: boolean) =>
    ed.update((_p, s) => {
      if (v) s.fixed_view = true;
      else delete s.fixed_view;
    });
  return (
    <Field
      label="Visite"
      hint={
        fixed
          ? "Le visiteur regarde la scène depuis sa place, en tournant le téléphone : c'est le plus stable, mais la scène avance avec lui s'il marche."
          : "Le visiteur peut tourner autour de la scène et s'en approcher : le téléphone suit le sol (la scène peut parfois trembler un peu)."
      }
    >
      <div className="radios">
        <label className="radio">
          <input type="radio" name="view" checked={!fixed} onChange={() => set(false)} />
          <span>Se déplacer autour</span>
        </label>
        <label className="radio">
          <input type="radio" name="view" checked={fixed} onChange={() => set(true)} />
          <span>Point de vue fixe</span>
        </label>
      </div>
      {first && first.id !== ed.scene.id ? <p className="muted small">La visite garde le réglage de la scène où elle commence, ici « {first.name} » : celui de cette scène ne compte que si on l'ouvre en premier.</p> : null}
    </Field>
  );
}

const round6 = (v: number): number => Math.round(v * 1e6) / 1e6;

/** Ancrage géolocalisé : le lieu (position de l'appareil ou coordonnées), le rayon d'apparition, l'orientation. */
function GeoAnchor({ ed }: { ed: Editor }) {
  useEditor(ed);
  const scene = ed.scene;
  const [msg, setMsg] = useState("");
  const [locating, setLocating] = useState(false);
  const [lat, lng] = scene.geo;
  const radius = geoRadius(scene);
  const heading = direction(geoHeading(scene));

  const here = () => {
    if (!("geolocation" in navigator)) {
      setMsg("Ce navigateur ne donne pas sa position : saisissez les coordonnées.");
      return;
    }
    setLocating(true);
    setMsg("Recherche de la position…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        ed.update((_p, s) => void (s.geo = [round6(pos.coords.latitude), round6(pos.coords.longitude)]));
        setMsg(`Position enregistrée, à ${formatDistance(pos.coords.accuracy)} près. Sur place avec un téléphone, c'est le plus précis.`);
      },
      (err) => {
        setLocating(false);
        setMsg(err.code === err.PERMISSION_DENIED ? "Localisation refusée : autorisez-la pour ce site, ou saisissez les coordonnées." : "Position introuvable : réessayez (dehors, c'est plus précis), ou saisissez les coordonnées.");
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  };

  return (
    <>
      <Field label="Lieu (latitude, longitude)" hint="Là où la scène apparaît. Copiez les coordonnées d'une carte, ou prenez la position de cet appareil.">
        <div className="row">
          <NumberInput value={lat} step={0.0001} digits={6} min={-90} max={90} onChange={(v) => ed.update((_p, s) => void (s.geo = [v, s.geo[1]]), "geo")} />
          <NumberInput value={lng} step={0.0001} digits={6} min={-180} max={180} onChange={(v) => ed.update((_p, s) => void (s.geo = [s.geo[0], v]), "geo")} />
        </div>
      </Field>
      <div className="row row--wrap">
        <button type="button" className="btn btn--ghost" disabled={locating} onClick={here}>
          <LocateFixed size={16} /> Utiliser ma position
        </button>
        <a className="btn btn--ghost" href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`} target="_blank" rel="noreferrer">
          <MapPin size={16} /> Voir sur la carte
        </a>
      </div>
      {msg ? <p className="muted small">{msg}</p> : null}
      <Field label="Rayon d'apparition" hint="La scène apparaît quand le visiteur est à moins de cette distance du lieu. Le GPS d'un téléphone se trompe de 5 à 30 m : 30 m est un bon début.">
        <NumberInput value={radius} step={5} min={5} max={1000} digits={0} unit="m" onChange={(v) => ed.update((_p, s) => void (s.geo_radius = v), "geo_radius")} />
      </Field>
      <Field label="Orientation" hint="Le fond de la vue 3D (la flèche au sol) regardera dans cette direction : placez devant ce que le visiteur doit voir en premier.">
        <Select value={heading.deg} options={DIRECTIONS.map((d) => ({ value: d.deg, label: `Vers le ${d.name}` }))} onChange={(v) => ed.update((_p, s) => void (s.geo_heading = v))} />
      </Field>
      <p className="muted small">
        Sur place, le visiteur voit la distance et la direction du lieu ; à moins de {radius} m, il touche l'écran et la scène se pose devant lui, orientée avec la boussole du téléphone.
      </p>
    </>
  );
}

function NodeInspector({ ed, n }: { ed: Editor; n: SceneNode }) {
  const st = useEditor(ed);
  const [askDelete, setAskDelete] = useState(false);
  const [lock, setLock] = usePref(SCALE_LOCK, true);
  const edit = (fn: (x: SceneNode) => void, merge?: string) =>
    ed.update((_p, s) => {
      const x = s.nodes.find((y) => y.id === n.id);
      if (x) fn(x);
    }, merge && `${merge}:${n.id}`);
  const usedBy = ed.scene.behaviors.filter((b) => b.owner === n.id).length;
  const info = ed.nodeInfo(n.id);
  const assetId = nodeAssetId(n.kind);
  const asset = assetId === null ? undefined : findAsset(st.project, assetId);
  // Un modèle sans animation n'a rien à lire : pas de section « Animation du modèle ».
  const showMedia = isAnimatable(n.kind) && !("Model" in n.kind && (info?.clips ?? 0) === 0);
  return (
    <>
      <h3 className="section-title section-title--help">
        Objet <HelpLink page="placer" />
      </h3>
      {info?.error ? (
        <p className="status status--error small">
          <TriangleAlert size={16} /> Ce fichier ne s'affiche pas : {info.error}.
        </p>
      ) : null}
      <Field label="Nom" hint={asset ? `Fichier : ${assetLabel(asset)}` : undefined}>
        <TextInput value={n.name} maxLength={40} onChange={(v) => edit((x) => (x.name = v || x.name))} />
      </Field>
      {"Text" in n.kind ? (
        <Field label="Texte">
          <TextInput
            value={n.kind.Text.text}
            maxLength={120}
            onChange={(v) =>
              edit((x) => {
                if ("Text" in x.kind) x.kind.Text.text = v;
              })
            }
          />
        </Field>
      ) : null}
      <Field label="Position (cm)">
        <Vec3Input value={[n.pos[0] * 100, n.pos[1] * 100, n.pos[2] * 100]} digits={1} onChange={(v) => edit((x) => (x.pos = [v[0] / 100, v[1] / 100, v[2] / 100]), "pos")} />
      </Field>
      <Field label="Rotation (°)">
        <Vec3Input value={n.rot} step={5} digits={1} onChange={(v) => edit((x) => (x.rot = v), "rot")} />
      </Field>
      <Field label="Taille (%) — largeur, hauteur, profondeur" hint={lock ? "Cadenas fermé : les proportions sont gardées, ici et avec la poignée Redimensionner." : "Cadenas ouvert : chaque dimension change seule. Maj en tirant la poignée garde les proportions."}>
        <div className="size-row">
          <Vec3Input value={[n.scale[0] * 100, n.scale[1] * 100, n.scale[2] * 100]} step={5} digits={0} labels={["L", "H", "P"]} onChange={(v) => edit((x) => (x.scale = scaleFrom(x.scale, v, lock)), "scale")} />
          <button type="button" className="icon-btn" aria-pressed={lock} aria-label={lock ? "Déverrouiller les proportions" : "Verrouiller les proportions"} title={lock ? "Proportions verrouillées" : "Proportions libres"} onClick={() => setLock(!lock)}>
            {lock ? <Lock size={16} /> : <LockOpen size={16} />}
          </button>
        </div>
      </Field>
      {"Wall" in n.kind && n.kind.Wall.layout === "Orb" ? null : (
        <Field label={"Shape" in n.kind || "Text" in n.kind || "Wall" in n.kind ? "Couleur" : "Teinte"} hint={"Wall" in n.kind ? "Bandes de cette couleur avec le texte en noir, une sur deux à l'inverse." : undefined}>
          <input className="color" type="color" value={hex(n.color)} onChange={(e) => edit((x) => (x.color = fromHex(e.target.value)), "color")} />
        </Field>
      )}
      {showMedia ? <MediaSection ed={ed} n={n} clips={info?.clips ?? 0} edit={edit} /> : null}
      {"Wall" in n.kind ? <WallSection ed={ed} n={n} wall={n.kind.Wall} /> : null}
      <div className="stack">
        <Toggle label="Visible au départ" checked={n.visible} onChange={(v) => edit((x) => (x.visible = v))} />
        <Toggle label="Projette une ombre" checked={n.cast_shadows} onChange={(v) => edit((x) => (x.cast_shadows = v))} />
        <Toggle label="Verrouillé" checked={n.locked} onChange={(v) => edit((x) => (x.locked = v))} />
      </div>
      <div className="row row--wrap">
        <button type="button" className="btn btn--ghost" onClick={() => edit((x) => (x.pos = [x.pos[0], 0, x.pos[2]]))}>
          <ArrowDownToLine size={16} /> Poser au sol
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => duplicateNode(ed, n.id)}>
          <Copy size={16} /> Dupliquer
        </button>
        <button type="button" className="btn btn--danger-ghost" onClick={() => setAskDelete(true)}>
          <Trash size={16} /> Supprimer
        </button>
      </div>
      <Confirm
        open={askDelete}
        title={`Supprimer « ${n.name} » ?`}
        message={`${usedBy ? `Ses ${usedBy} comportement(s) seront supprimés aussi. ` : ""}Son fichier reste dans la bibliothèque (panneau Contenu). Vous pourrez annuler.`}
        confirmLabel="Supprimer"
        danger
        onCancel={() => setAskDelete(false)}
        onConfirm={() => {
          setAskDelete(false);
          deleteNode(ed, n.id);
        }}
      />
    </>
  );
}

export function duplicateNode(ed: Editor, id: number): void {
  let copyId: number | null = null;
  ed.update((p, s) => {
    const n = s.nodes.find((x) => x.id === id);
    if (!n) return;
    const c = structuredClone(n);
    c.id = newId(p);
    c.name = `${n.name} copie`.slice(0, 40);
    c.pos = [n.pos[0] + 0.1, n.pos[1], n.pos[2] + 0.1];
    s.nodes.push(c);
    copyId = c.id;
    // Les comportements de l'objet sont copiés avec lui.
    for (const b of s.behaviors.filter((x) => x.owner === id)) {
      const cb = structuredClone(b);
      cb.id = newId(p);
      cb.owner = c.id;
      s.behaviors.push(cb);
    }
  });
  if (copyId !== null) ed.select(copyId);
}

export function deleteNode(ed: Editor, id: number): void {
  ed.update((_p, s) => {
    s.nodes = s.nodes.filter((x) => x.id !== id);
    s.behaviors = s.behaviors.filter((b) => b.owner !== id);
    // Les actions et déclencheurs qui visaient l'objet reviennent à « cet objet » / « la caméra ».
    for (const b of s.behaviors) {
      if (b.trigger.target === id) b.trigger.target = 0;
      for (const a of b.actions) {
        if (a.subject === id) a.subject = 0;
        if (a.target === id) a.target = 0;
      }
    }
  });
  ed.select(null);
}

/** Lecture (vidéo, suite d'images, animation de modèle) et fichiers d'une vidéo. */
function MediaSection({ ed, n, clips, edit }: { ed: Editor; n: SceneNode; clips: number; edit: (fn: (x: SceneNode) => void) => void }) {
  const st = useEditor(ed);
  const [msg, setMsg] = useState("");
  const mainInput = useRef<HTMLInputElement>(null);
  const altInput = useRef<HTMLInputElement>(null);
  const video = "Video" in n.kind ? findAsset(st.project, n.kind.Video.asset) : undefined;
  const model = "Model" in n.kind;
  const replace = async (slot: "file" | "alt", f: File | undefined) => {
    if (!f || !video) return;
    setMsg("Copie du fichier…");
    try {
      const w = await ed.setVideoFile(video.id, slot, f);
      setMsg(w.length ? w.join(" · ") : "Fichier remplacé.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <>
      <h3 className="section-title">{model ? "Animation du modèle" : "Lecture"}</h3>
      {model ? (
        <p className="muted small">
          {clips > 1 ? `Ce modèle contient ${clips} animations : la première se joue selon ces réglages ; l'action « Lire l'animation » choisit laquelle.` : "La première animation du modèle se joue selon ces réglages."}
        </p>
      ) : null}
      <div className="stack">
        <Toggle label="Lecture automatique" checked={n.media.autoplay} onChange={(v) => edit((x) => (x.media.autoplay = v))} />
        <Toggle label="En boucle" checked={n.media.loop} onChange={(v) => edit((x) => (x.media.loop = v))} />
        {video ? <Toggle label="Avec le son" checked={n.media.sound} onChange={(v) => edit((x) => (x.media.sound = v))} /> : null}
      </div>
      {video ? (
        <>
          <Field label="Version principale (Android, ordinateur)" hint="WebM avec transparence, ou MP4 sans transparence.">
            <div className="file-row">
              <span className="file-row__name">{video.file}</span>
              <button type="button" className="btn btn--ghost" onClick={() => mainInput.current?.click()}>
                Remplacer
              </button>
            </div>
          </Field>
          <Field label="Version iPhone (Safari)" hint="HEVC avec transparence (.mov exporté de Final Cut, After Effects…). Sans elle, l'iPhone lit la version principale.">
            <div className="file-row">
              <span className={`file-row__name${video.alt ? "" : " muted"}`}>{video.alt ?? "aucune"}</span>
              <button type="button" className="btn btn--ghost" onClick={() => altInput.current?.click()}>
                {video.alt ? "Remplacer" : "Ajouter"}
              </button>
            </div>
          </Field>
          <input ref={mainInput} type="file" hidden accept=".webm,.mp4,.mov" onChange={(e) => void replace("file", e.target.files?.[0]).finally(() => (e.target.value = ""))} />
          <input ref={altInput} type="file" hidden accept=".mov,.mp4" onChange={(e) => void replace("alt", e.target.files?.[0]).finally(() => (e.target.value = ""))} />
          {msg ? <p className="muted small">{msg}</p> : null}
        </>
      ) : null}
    </>
  );
}

/** Ancrage image : image repère (choisie dans la bibliothèque ou importée ici), taille imprimée, préparation du suivi. */
function ImageAnchor({ ed }: { ed: Editor }) {
  const st = useEditor(ed);
  const scene = ed.scene;
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [importMsg, setImportMsg] = useState("");
  const pick = useRef<HTMLInputElement>(null);
  const images = st.project.assets.filter((a) => a.kind === "Image");
  const img = findAsset(st.project, scene.anchor_image);
  const prepare = async () => {
    if (!img) return;
    setError("");
    setProgress(0);
    try {
      await ed.prepareTarget(img.id, setProgress);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setProgress(null);
    }
  };
  // L'image repère va dans la bibliothèque sans devenir un objet de la scène.
  const importTarget = async (f: File | undefined) => {
    if (!f) return;
    setImportMsg("Import…");
    try {
      const r = await ed.importFiles([f], { addToScene: false });
      const id = r.ids[0];
      const a = id === undefined ? undefined : findAsset(ed.get().project, id);
      if (a?.kind === "Image") {
        ed.update((_p, s) => void (s.anchor_image = a.id));
        setImportMsg("");
      } else if (a) setImportMsg("Ce fichier est une animation : choisissez une image fixe .jpg ou .png.");
      else setImportMsg([...r.warnings, r.refused.length ? "Format non pris en charge : choisissez une image .jpg ou .png." : ""].join(" ").trim() || "Import impossible.");
    } catch (e) {
      setImportMsg(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <>
      <Field label="Image repère" hint="L'affiche, la carte ou le flyer que le visiteur vise avec son téléphone. Importée ici, elle n'est pas ajoutée à la scène.">
        <Select value={scene.anchor_image} options={[{ value: 0, label: images.length ? "Choisir une image…" : "Aucune image dans le projet" }, ...images.map((a) => ({ value: a.id, label: assetLabel(a) }))]} onChange={(v) => ed.update((_p, s) => void (s.anchor_image = v))} />
      </Field>
      <button type="button" className="btn btn--ghost btn--block" onClick={() => pick.current?.click()}>
        <ImageUp size={16} /> Importer une image repère…
      </button>
      <input
        ref={pick}
        type="file"
        hidden
        accept=".jpg,.jpeg,.png,.webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          void importTarget(f);
        }}
      />
      {importMsg ? <p className="muted small">{importMsg}</p> : null}
      <Field label="Largeur de l'image imprimée" hint="Sert à donner aux objets leur vraie taille sur l'image.">
        <NumberInput value={scene.anchor_size * 100} step={1} min={2} max={1000} digits={1} unit="cm" onChange={(v) => ed.update((_p, s) => void (s.anchor_size = v / 100), "anchor_size")} />
      </Field>
      {img ? (
        <div className="stack">
          {progress !== null ? (
            <p className="muted small">Préparation du suivi : {Math.round(progress)} %</p>
          ) : img.target ? (
            <p className="small ok-text">Suivi prêt.</p>
          ) : (
            <p className="muted small">Le suivi sera préparé à l'export (quelques secondes), ou dès maintenant :</p>
          )}
          {progress === null ? (
            <button type="button" className="btn btn--ghost" onClick={() => void prepare()}>
              {img.target ? "Préparer à nouveau" : "Préparer le suivi"}
            </button>
          ) : null}
          {error ? <p className="warn small">{error}</p> : null}
          <p className="muted small">Les objets se posent sur l'image comme sur un sol. Une image contrastée, riche en détails et sans motif répété se suit le mieux.</p>
        </div>
      ) : null}
    </>
  );
}
