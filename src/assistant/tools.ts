// Outils de l'assistant IA : ce que Claude peut faire dans le projet ouvert. Chaque outil est décrit pour l'API
// (TOOLS) et exécuté par runTool() sur une copie du projet, dans Editor.update() : tout passe par l'historique
// (Annuler défait ce que l'IA a fait) et par l'enregistrement habituel du fichier .ar.
// Les entrées viennent du modèle : elles sont vérifiées ici une à une, une entrée invalide renvoie une erreur lisible
// au modèle (ToolInputError) sans rien modifier.

import {
  ACTIONS,
  ANCHOR_LABEL,
  ANCHORS,
  AXES,
  EASINGS,
  EFFECTS,
  findAsset,
  FIT_SIZE,
  makeNode,
  newAction,
  newId,
  newTrigger,
  nodeAssetId,
  SHAPE_COLOR,
  SHAPE_LABEL,
  SHAPES,
  TRIGGERS,
  type Action,
  type NodeKind,
  type Project,
  type Rgb,
  type Scene,
  type SceneNode,
  type Trigger,
  type Vec3,
} from "../core/model.ts";

/** Définition d'un outil telle que l'API l'attend (nom, description, schéma JSON des entrées). */
export interface ToolDefinition {
  name: string;
  description: string;
  input_schema: { type: "object"; properties: Record<string, unknown>; required?: string[] };
}

/** Résultat d'un outil : texte renvoyé au modèle, résumé montré dans le panneau, scène ou objet à afficher. */
export interface ToolOutcome {
  result: string;
  label: string;
  showScene?: number;
  select?: number;
}

export class ToolInputError extends Error {}

const vec3 = { type: "array", items: { type: "number" }, minItems: 3, maxItems: 3 };
const id = (what: string) => ({ type: "integer", description: what });

export const TOOLS: readonly ToolDefinition[] = [
  {
    name: "get_project",
    description:
      "Lit le projet ouvert : scènes (ancrage, objets, comportements), fichiers importés et scène affichée. À appeler avant de modifier quoi que ce soit, et de nouveau si l'utilisateur a pu changer le projet entre deux messages.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "add_object",
    description:
      "Ajoute un objet à une scène : une forme de départ (kind 'shape'), un texte (kind 'text') ou un fichier importé du projet (kind 'asset' : modèle, image, vidéo ou animation ; pas un son). Unités : pos en mètres (Y vers le haut, l'ancrage est l'origine), rot en degrés, scale multiplie la taille de départ (environ 30 cm), color en RVB 0-255. Sans pos, l'objet est posé à côté des autres. Renvoie l'id de l'objet.",
    input_schema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["shape", "text", "asset"] },
        shape: { type: "string", enum: [...SHAPES] },
        text: { type: "string", description: "Texte affiché (kind 'text')." },
        asset: id("Id du fichier (kind 'asset')."),
        scene: id("Scène où ajouter l'objet ; par défaut la scène affichée."),
        name: { type: "string" },
        pos: vec3,
        rot: vec3,
        scale: vec3,
        color: vec3,
      },
      required: ["kind"],
    },
  },
  {
    name: "update_object",
    description: "Modifie un objet : seuls les champs donnés changent. Mêmes unités que add_object.",
    input_schema: {
      type: "object",
      properties: {
        object: id("Id de l'objet."),
        name: { type: "string" },
        pos: vec3,
        rot: vec3,
        scale: vec3,
        color: vec3,
        visible: { type: "boolean", description: "false : l'objet est masqué au départ (une action Afficher peut le montrer)." },
        text: { type: "string", description: "Nouveau texte (objets texte seulement)." },
      },
      required: ["object"],
    },
  },
  {
    name: "delete_object",
    description: "Supprime un objet et ses comportements ; les actions qui le visaient reviennent à « cet objet » ou « la caméra ».",
    input_schema: { type: "object", properties: { object: id("Id de l'objet.") }, required: ["object"] },
  },
  {
    name: "add_scene",
    description: "Ajoute une scène vide. anchor : Horizontal (sol, table), Vertical (mur), Image (image repère), Geo (lieu GPS).",
    input_schema: { type: "object", properties: { name: { type: "string" }, anchor: { type: "string", enum: [...ANCHORS] } }, required: ["name"] },
  },
  {
    name: "update_scene",
    description:
      "Modifie une scène : nom, ancrage, image repère (id d'un fichier image du projet, ancrage Image), largeur réelle de l'image imprimée en mètres, lieu [latitude, longitude], rayon d'apparition en mètres (5 à 1000) et orientation en degrés depuis le nord (ancrage Geo).",
    input_schema: {
      type: "object",
      properties: {
        scene: id("Id de la scène."),
        name: { type: "string" },
        anchor: { type: "string", enum: [...ANCHORS] },
        anchor_image: id("Id du fichier image repère."),
        anchor_size: { type: "number" },
        geo: { type: "array", items: { type: "number" }, minItems: 2, maxItems: 2 },
        geo_radius: { type: "number" },
        geo_heading: { type: "number" },
      },
      required: ["scene"],
    },
  },
  {
    name: "delete_scene",
    description: "Supprime une scène et tout ce qu'elle contient (impossible pour la dernière scène).",
    input_schema: { type: "object", properties: { scene: id("Id de la scène.") }, required: ["scene"] },
  },
  {
    name: "add_behavior",
    description: [
      "Ajoute un comportement à un objet : un déclencheur puis une suite d'actions, jouées l'une après l'autre (with_previous : en même temps que la précédente).",
      "Déclencheurs (trigger.kind) : Start (ouverture de la scène), Tap (appui sur trigger.target, 0 = l'objet du comportement), ProximityEnter / ProximityExit (le visiteur entre ou sort à trigger.distance mètres).",
      "Actions (kind) : Move (vec = décalage en cm), Rotate (vec = degrés), Scale (amount = multiplicateur), Spin (axis, reverse), Bounce (amount = hauteur en cm, rebounds), Orbit (autour de target, 0 = l'ancrage), Show, Hide (effect), Wait, MoveTo / Follow (vers target, 0 = la caméra ; amount = distance gardée en cm), Aim (viser target, billboard), PlayAudio (asset = id d'un son, amount = volume 0 à 1), PlayAnimation (clip), OpenUrl (url), ChangeScene (scene), TakePhoto (photo de l'écran du visiteur, qu'il peut enregistrer ou partager).",
      "Champs communs : subject (objet animé, 0 = l'objet du comportement), duration et delay en secondes, easing, count (lectures, 0 = sans fin), back_and_forth.",
      "repeat : lectures de toute la suite (0 = sans fin).",
    ].join(" "),
    input_schema: {
      type: "object",
      properties: {
        object: id("Id de l'objet qui porte le comportement."),
        name: { type: "string" },
        trigger: {
          type: "object",
          properties: { kind: { type: "string", enum: [...TRIGGERS] }, target: { type: "integer" }, distance: { type: "number" }, restart: { type: "boolean" } },
          required: ["kind"],
        },
        actions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              kind: { type: "string", enum: [...ACTIONS] },
              subject: { type: "integer" },
              duration: { type: "number" },
              delay: { type: "number" },
              easing: { type: "string", enum: [...EASINGS] },
              count: { type: "integer" },
              back_and_forth: { type: "boolean" },
              with_previous: { type: "boolean" },
              vec: vec3,
              amount: { type: "number" },
              rebounds: { type: "integer" },
              axis: { type: "string", enum: [...AXES] },
              reverse: { type: "boolean" },
              target: { type: "integer" },
              effect: { type: "string", enum: [...EFFECTS] },
              billboard: { type: "boolean" },
              url: { type: "string" },
              asset: { type: "integer" },
              scene: { type: "integer" },
              clip: { type: "integer" },
            },
            required: ["kind"],
          },
        },
        repeat: { type: "integer" },
      },
      required: ["object", "trigger", "actions"],
    },
  },
  {
    name: "delete_behavior",
    description: "Supprime un comportement.",
    input_schema: { type: "object", properties: { behavior: id("Id du comportement.") }, required: ["behavior"] },
  },
  {
    name: "show_scene",
    description: "Affiche une scène dans l'éditeur (sans rien modifier), pour que l'utilisateur voie le résultat.",
    input_schema: { type: "object", properties: { scene: id("Id de la scène.") }, required: ["scene"] },
  },
];

/** Outils qui ne modifient pas le projet : exécutés sans passer par l'historique. */
export const READ_ONLY_TOOLS: ReadonlySet<string> = new Set(["get_project", "show_scene"]);

// ---------- lecture des entrées ----------

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const fail = (msg: string): never => {
  throw new ToolInputError(msg);
};

function optNum(o: Obj, k: string): number | undefined {
  const v = o[k];
  if (v === undefined || v === null) return undefined;
  return typeof v === "number" && Number.isFinite(v) ? v : fail(`« ${k} » doit être un nombre.`);
}
function optInt(o: Obj, k: string): number | undefined {
  const v = optNum(o, k);
  return v === undefined || Number.isInteger(v) ? v : fail(`« ${k} » doit être un entier.`);
}
function reqInt(o: Obj, k: string): number {
  return optInt(o, k) ?? fail(`« ${k} » est obligatoire.`);
}
function optStr(o: Obj, k: string, max: number): string | undefined {
  const v = o[k];
  if (v === undefined || v === null) return undefined;
  return typeof v === "string" ? v.slice(0, max) : fail(`« ${k} » doit être un texte.`);
}
function optBool(o: Obj, k: string): boolean | undefined {
  const v = o[k];
  if (v === undefined || v === null) return undefined;
  return typeof v === "boolean" ? v : fail(`« ${k} » doit valoir true ou false.`);
}
function optOne<T extends string>(o: Obj, k: string, all: readonly T[]): T | undefined {
  const v = o[k];
  if (v === undefined || v === null) return undefined;
  return all.find((x) => x === v) ?? fail(`« ${k} » doit être l'une de ces valeurs : ${all.join(", ")}.`);
}
function optVec3(o: Obj, k: string): Vec3 | undefined {
  const v = o[k];
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v) || v.length !== 3) return fail(`« ${k} » doit être une liste de 3 nombres.`);
  const items: unknown[] = v;
  const [x, y, z] = items;
  if (typeof x !== "number" || typeof y !== "number" || typeof z !== "number" || ![x, y, z].every(Number.isFinite)) return fail(`« ${k} » doit être une liste de 3 nombres.`);
  return [x, y, z];
}
function optColor(o: Obj, k: string): Rgb | undefined {
  const v = optVec3(o, k);
  return v ? [clampInt(v[0], 0, 255), clampInt(v[1], 0, 255), clampInt(v[2], 0, 255)] : undefined;
}
const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
const clampInt = (v: number, min: number, max: number): number => Math.round(clamp(v, min, max));
/** Taille : jamais nulle ni négative (l'objet disparaîtrait ou se retournerait). */
const safeScale = (s: Vec3): Vec3 => [clamp(s[0], 0.01, 100), clamp(s[1], 0.01, 100), clamp(s[2], 0.01, 100)];

// ---------- recherche dans le projet ----------

function sceneOf(p: Project, sceneId: number): Scene {
  return p.scenes.find((s) => s.id === sceneId) ?? fail(`Aucune scène n'a l'id ${sceneId}.`);
}
function nodeOf(p: Project, nodeId: number): { scene: Scene; node: SceneNode } {
  for (const scene of p.scenes) {
    const node = scene.nodes.find((n) => n.id === nodeId);
    if (node) return { scene, node };
  }
  return fail(`Aucun objet n'a l'id ${nodeId}.`);
}
/** Objet visé par une action ou un déclencheur : 0, ou un objet de la même scène. */
function targetIn(scene: Scene, objId: number, field: string): number {
  if (objId === 0 || scene.nodes.some((n) => n.id === objId)) return objId;
  return fail(`« ${field} » : l'objet ${objId} n'est pas dans la scène « ${scene.name} ».`);
}

function kindLabel(p: Project, k: NodeKind): string {
  if ("Shape" in k) return SHAPE_LABEL[k.Shape];
  if ("Text" in k) return `texte « ${k.Text.text} »`;
  if ("Wall" in k) return `mur de phrases (${k.Wall.source ? "source en direct" : `${k.Wall.texts.length} phrases saisies`})`;
  const assetId = nodeAssetId(k);
  const a = assetId === null ? undefined : findAsset(p, assetId);
  return a ? `${a.kind} « ${a.name} »` : "fichier manquant";
}

/** Résumé du projet pour le modèle (JSON compact, ids compris). */
export function describeProject(p: Project, sceneId: number): string {
  return JSON.stringify({
    name: p.name,
    shown_scene: sceneId,
    scenes: p.scenes.map((s) => ({
      id: s.id,
      name: s.name,
      anchor: s.anchor,
      ...(s.anchor === "Image" ? { anchor_image: s.anchor_image, anchor_size: s.anchor_size } : {}),
      ...(s.anchor === "Geo" ? { geo: s.geo, geo_radius: s.geo_radius, geo_heading: s.geo_heading } : {}),
      objects: s.nodes.map((n) => ({ id: n.id, name: n.name, kind: kindLabel(p, n.kind), pos: n.pos, rot: n.rot, scale: n.scale, color: n.color, visible: n.visible })),
      behaviors: s.behaviors.map((b) => ({ id: b.id, name: b.name, object: b.owner, enabled: b.enabled, trigger: b.trigger, actions: b.actions, repeat: b.repeat })),
    })),
    assets: p.assets.map((a) => ({ id: a.id, name: a.name, kind: a.kind, file: a.file })),
  });
}

// ---------- exécution ----------

/**
 * Exécute un outil sur `p` (une copie, pour les outils qui modifient). `sceneId` : la scène affichée dans l'éditeur.
 * Lève ToolInputError si l'entrée est invalide ; dans ce cas, rien n'a été modifié d'utile (la copie est abandonnée).
 */
export function runTool(p: Project, sceneId: number, name: string, input: unknown): ToolOutcome {
  const o: Obj = isObj(input) ? input : {};
  switch (name) {
    case "get_project":
      return { result: describeProject(p, sceneId), label: "Lecture du projet" };

    case "show_scene": {
      const s = sceneOf(p, reqInt(o, "scene"));
      return { result: `Scène ${s.id} affichée.`, label: `Scène « ${s.name} » affichée`, showScene: s.id };
    }

    case "add_object": {
      const scene = sceneOf(p, optInt(o, "scene") ?? sceneId);
      const kindName = optOne(o, "kind", ["shape", "text", "asset"] as const) ?? fail("« kind » est obligatoire.");
      let kind: NodeKind;
      let label: string;
      let color: Rgb = [255, 255, 255];
      if (kindName === "shape") {
        const shape = optOne(o, "shape", SHAPES) ?? fail("« shape » est obligatoire pour une forme.");
        kind = { Shape: shape };
        label = SHAPE_LABEL[shape];
        color = SHAPE_COLOR[shape];
      } else if (kindName === "text") {
        const text = optStr(o, "text", 200) ?? fail("« text » est obligatoire pour un texte.");
        kind = { Text: { text } };
        label = "Texte";
      } else {
        const assetId = reqInt(o, "asset");
        const a = findAsset(p, assetId) ?? fail(`Aucun fichier n'a l'id ${assetId}.`);
        if (a.kind === "Audio") fail("Un son ne s'ajoute pas comme objet : utilisez l'action PlayAudio dans un comportement.");
        if (a.kind === "Font") fail("Une police ne s'ajoute pas comme objet : elle se choisit dans les réglages d'un mur de phrases.");
        kind = a.kind === "Model" ? { Model: { asset: a.id } } : a.kind === "Image" ? { Image: { asset: a.id } } : a.kind === "Video" ? { Video: { asset: a.id } } : { Sequence: { asset: a.id } };
        label = a.name;
      }
      const pos = optVec3(o, "pos") ?? nextSpot(scene);
      const n = makeNode(p, kind, (optStr(o, "name", 40) ?? label).slice(0, 40), pos, optColor(o, "color") ?? color);
      const rot = optVec3(o, "rot");
      const scale = optVec3(o, "scale");
      if (rot) n.rot = rot;
      if (scale) n.scale = safeScale(scale);
      scene.nodes.push(n);
      return { result: `Objet ${n.id} ajouté à la scène ${scene.id}.`, label: `« ${n.name} » ajouté`, showScene: scene.id, select: n.id };
    }

    case "update_object": {
      const { scene, node } = nodeOf(p, reqInt(o, "object"));
      const name = optStr(o, "name", 40);
      const pos = optVec3(o, "pos");
      const rot = optVec3(o, "rot");
      const scale = optVec3(o, "scale");
      const color = optColor(o, "color");
      const visible = optBool(o, "visible");
      const text = optStr(o, "text", 200);
      if (text !== undefined && !("Text" in node.kind)) fail("« text » ne s'applique qu'à un objet texte.");
      if (name !== undefined) node.name = name;
      if (pos) node.pos = pos;
      if (rot) node.rot = rot;
      if (scale) node.scale = safeScale(scale);
      if (color) node.color = color;
      if (visible !== undefined) node.visible = visible;
      if (text !== undefined) node.kind = { Text: { text } };
      return { result: `Objet ${node.id} modifié.`, label: `« ${node.name} » modifié`, showScene: scene.id, select: node.id };
    }

    case "delete_object": {
      const { scene, node } = nodeOf(p, reqInt(o, "object"));
      removeNode(scene, node.id);
      return { result: `Objet ${node.id} supprimé.`, label: `« ${node.name} » supprimé`, showScene: scene.id };
    }

    case "add_scene": {
      const anchor = optOne(o, "anchor", ANCHORS) ?? "Horizontal";
      const ref = p.scenes.find((s) => s.id === sceneId) ?? p.scenes[0];
      const s: Scene = {
        id: newId(p),
        name: optStr(o, "name", 40) ?? `Scène ${p.scenes.length + 1}`,
        anchor,
        anchor_image: 0,
        anchor_size: ref?.anchor_size ?? 0.2,
        geo: ref ? [ref.geo[0], ref.geo[1]] : [48.8584, 2.2945],
        nodes: [],
        behaviors: [],
      };
      p.scenes.push(s);
      return { result: `Scène ${s.id} ajoutée (${s.anchor}).`, label: `Scène « ${s.name} » ajoutée`, showScene: s.id };
    }

    case "update_scene": {
      const s = sceneOf(p, reqInt(o, "scene"));
      const name = optStr(o, "name", 40);
      const anchor = optOne(o, "anchor", ANCHORS);
      const image = optInt(o, "anchor_image");
      const size = optNum(o, "anchor_size");
      const radius = optNum(o, "geo_radius");
      const heading = optNum(o, "geo_heading");
      const geoRaw = o.geo;
      if (image !== undefined && image !== 0 && findAsset(p, image)?.kind !== "Image") fail(`Le fichier ${image} n'est pas une image du projet.`);
      if (name !== undefined) s.name = name;
      if (anchor) s.anchor = anchor;
      if (image !== undefined) s.anchor_image = image;
      if (size !== undefined) s.anchor_size = clamp(size, 0.02, 10);
      if (radius !== undefined) s.geo_radius = clamp(radius, 5, 1000);
      if (heading !== undefined) s.geo_heading = ((heading % 360) + 360) % 360;
      if (geoRaw !== undefined) {
        if (!Array.isArray(geoRaw) || geoRaw.length !== 2) fail("« geo » doit être [latitude, longitude].");
        const items: unknown[] = Array.isArray(geoRaw) ? geoRaw : [];
        const [lat, lon] = items;
        if (typeof lat !== "number" || typeof lon !== "number" || Math.abs(lat) > 90 || Math.abs(lon) > 180) return fail("« geo » doit être [latitude, longitude] en degrés.");
        s.geo = [lat, lon];
      }
      return { result: `Scène ${s.id} modifiée (ancrage ${s.anchor}).`, label: `Scène « ${s.name} » : ${ANCHOR_LABEL[s.anchor]}`, showScene: s.id };
    }

    case "delete_scene": {
      const s = sceneOf(p, reqInt(o, "scene"));
      if (p.scenes.length < 2) fail("Impossible de supprimer la dernière scène du projet.");
      p.scenes = p.scenes.filter((x) => x.id !== s.id);
      for (const x of p.scenes) for (const b of x.behaviors) for (const a of b.actions) if (a.scene === s.id) a.scene = 0;
      return { result: `Scène ${s.id} supprimée.`, label: `Scène « ${s.name} » supprimée` };
    }

    case "add_behavior": {
      const { scene, node } = nodeOf(p, reqInt(o, "object"));
      const trigger = readTrigger(scene, o.trigger);
      if (!Array.isArray(o.actions)) fail("« actions » doit être une liste.");
      const list: unknown[] = Array.isArray(o.actions) ? o.actions : [];
      if (list.length > 30) fail("30 actions au plus par comportement.");
      const actions = list.map((a, i) => readAction(p, scene, a, i));
      const repeat = optInt(o, "repeat");
      const b = {
        id: newId(p),
        name: optStr(o, "name", 40) ?? `Comportement ${scene.behaviors.filter((x) => x.owner === node.id).length + 1}`,
        owner: node.id,
        enabled: true,
        trigger,
        actions,
        repeat: repeat === undefined ? 1 : clampInt(repeat, 0, 100),
      };
      scene.behaviors.push(b);
      return { result: `Comportement ${b.id} ajouté à l'objet ${node.id}.`, label: `Comportement ajouté à « ${node.name} »`, showScene: scene.id, select: node.id };
    }

    case "delete_behavior": {
      const behaviorId = reqInt(o, "behavior");
      const scene = p.scenes.find((s) => s.behaviors.some((b) => b.id === behaviorId)) ?? fail(`Aucun comportement n'a l'id ${behaviorId}.`);
      scene.behaviors = scene.behaviors.filter((b) => b.id !== behaviorId);
      return { result: `Comportement ${behaviorId} supprimé.`, label: "Comportement supprimé", showScene: scene.id };
    }

    default:
      return fail(`Outil inconnu : ${name}.`);
  }
}

function readTrigger(scene: Scene, raw: unknown): Trigger {
  if (!isObj(raw)) return fail("« trigger » doit être un objet avec « kind ».");
  const kind = optOne(raw, "kind", TRIGGERS) ?? fail("« trigger.kind » est obligatoire.");
  const t = newTrigger(kind);
  const target = optInt(raw, "target");
  const distance = optNum(raw, "distance");
  const restart = optBool(raw, "restart");
  if (target !== undefined) t.target = targetIn(scene, target, "trigger.target");
  if (distance !== undefined) t.distance = clamp(distance, 0.1, 100);
  if (restart !== undefined) t.restart = restart;
  return t;
}

function readAction(p: Project, scene: Scene, raw: unknown, i: number): Action {
  if (!isObj(raw)) return fail(`Action ${i + 1} : un objet avec « kind » est attendu.`);
  const kind = optOne(raw, "kind", ACTIONS) ?? fail(`Action ${i + 1} : « kind » est obligatoire.`);
  const a = newAction(kind);
  const num = (k: string) => optNum(raw, k);
  const subject = optInt(raw, "subject");
  const target = optInt(raw, "target");
  const duration = num("duration");
  const delay = num("delay");
  const count = optInt(raw, "count");
  const amount = num("amount");
  const rebounds = optInt(raw, "rebounds");
  const vec = optVec3(raw, "vec");
  const easing = optOne(raw, "easing", EASINGS);
  const axis = optOne(raw, "axis", AXES);
  const effect = optOne(raw, "effect", EFFECTS);
  const backAndForth = optBool(raw, "back_and_forth");
  const withPrevious = optBool(raw, "with_previous");
  const reverse = optBool(raw, "reverse");
  const billboard = optBool(raw, "billboard");
  const url = optStr(raw, "url", 500);
  const asset = optInt(raw, "asset");
  const sceneRef = optInt(raw, "scene");
  const clip = optInt(raw, "clip");
  if (subject !== undefined) a.subject = targetIn(scene, subject, `action ${i + 1}, subject`);
  if (target !== undefined) a.target = targetIn(scene, target, `action ${i + 1}, target`);
  if (duration !== undefined) a.duration = clamp(duration, 0, 600);
  if (delay !== undefined) a.delay = clamp(delay, 0, 600);
  if (count !== undefined) a.count = clampInt(count, 0, 1000);
  if (amount !== undefined) a.amount = clamp(amount, kind === "PlayAudio" ? 0 : -10000, kind === "PlayAudio" ? 1 : 10000);
  if (rebounds !== undefined) a.rebounds = clampInt(rebounds, 1, 50);
  if (vec) a.vec = vec;
  if (easing) a.easing = easing;
  if (axis) a.axis = axis;
  if (effect) a.effect = effect;
  if (backAndForth !== undefined) a.back_and_forth = backAndForth;
  if (withPrevious !== undefined) a.with_previous = withPrevious;
  if (reverse !== undefined) a.reverse = reverse;
  if (billboard !== undefined) a.billboard = billboard;
  if (clip !== undefined) a.clip = clampInt(clip, 0, 100);
  if (url !== undefined) {
    if (!/^https?:\/\//i.test(url)) fail(`Action ${i + 1} : l'adresse doit commencer par https:// ou http://.`);
    a.url = url;
  }
  if (asset !== undefined) {
    if (asset !== 0 && findAsset(p, asset)?.kind !== "Audio") fail(`Action ${i + 1} : le fichier ${asset} n'est pas un son du projet.`);
    a.asset = asset;
  }
  if (sceneRef !== undefined) {
    if (sceneRef !== 0 && !p.scenes.some((s) => s.id === sceneRef)) fail(`Action ${i + 1} : aucune scène n'a l'id ${sceneRef}.`);
    a.scene = sceneRef;
  }
  return a;
}

/** Retire un objet, ses comportements, et ramène à 0 ce qui le visait (comme la suppression dans l'éditeur). */
function removeNode(scene: Scene, nodeId: number): void {
  scene.nodes = scene.nodes.filter((n) => n.id !== nodeId);
  scene.behaviors = scene.behaviors.filter((b) => b.owner !== nodeId);
  for (const b of scene.behaviors) {
    if (b.trigger.target === nodeId) b.trigger.target = 0;
    for (const a of b.actions) {
      if (a.subject === nodeId) a.subject = 0;
      if (a.target === nodeId) a.target = 0;
    }
  }
}

/** Place libre à côté des objets existants (même règle que freeSpot() de l'éditeur, sans dépendre de React). */
function nextSpot(scene: Scene): Vec3 {
  const step = FIT_SIZE * 1.4;
  const busy = (x: number, z: number): boolean => scene.nodes.some((n) => Math.hypot(n.pos[0] - x, n.pos[2] - z) < step * 0.8);
  for (let ring = 0; ring < 8; ring++) {
    for (let i = -ring; i <= ring; i++) {
      for (const [x, z] of [
        [i, -ring],
        [i, ring],
        [-ring, i],
        [ring, i],
      ] as const) {
        if (!busy(x * step, z * step)) return [x * step, 0, z * step];
      }
    }
  }
  return [0, 0, 0];
}
