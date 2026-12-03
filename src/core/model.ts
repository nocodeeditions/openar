// Données d'un projet : scènes, objets, fichiers importés et comportements (déclencheur → actions).
// Enregistré en « Nom du projet.ar » (ce JSON) dans le dossier du projet, à côté d'un dossier `assets/` ; les projets
// d'avant la 0.18 ont un `project.json`, toujours lu (src/storage/project-file.ts).
// La forme JSON est celle de la version Rust (Studio AR, format "studio-ar/1") : les projets
// existants s'ouvrent tels quels. Les noms de champs restent donc en snake_case.

import { authorsLabel, parseCard, type ProjectCard } from "./card.ts";

export const FORMAT = "ar/1";
const LEGACY_FORMATS = ["studio-ar/1"];

/** Largeur par défaut d'une image repère imprimée (A4 en largeur ≈ 21 cm). */
export const DEFAULT_ANCHOR_SIZE = 0.2;

/** Taille (en mètres) dans laquelle sont ajustés les modèles importés et les formes de départ. */
export const FIT_SIZE = 0.3;

/** Longueur maximale du nom de l'auteur. */
export const AUTHOR_MAX = 80;
/** Nom d'un thème (dossier themes/<id>/, voir src/sdk/themes.ts) : celui de l'éditeur qui a créé le projet habille ses pages publiées. */
const THEME_ID = /^[a-z0-9][a-z0-9-]{0,31}$/;
/** Identifiant d'un plugin (plugin.json). */
const PLUGIN_ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;

/** Données JSON (celles qu'un plugin garde dans le projet). */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Rayon d'apparition par défaut d'une scène géolocalisée, en mètres. */
export const GEO_RADIUS = 30;

export type Vec3 = [number, number, number];
export type Rgb = [number, number, number];

export type AnchorKind = "Horizontal" | "Vertical" | "Image" | "Geo";
export const ANCHORS: readonly AnchorKind[] = ["Horizontal", "Vertical", "Image", "Geo"];
export const ANCHOR_LABEL: Record<AnchorKind, string> = {
  Horizontal: "Surface horizontale",
  Vertical: "Surface verticale",
  Image: "Image",
  Geo: "Géolocalisation",
};

export type Shape = "Cube" | "Sphere" | "Cylinder" | "Cone" | "Torus" | "Pyramid" | "Disc";
export const SHAPES: readonly Shape[] = ["Cube", "Sphere", "Cylinder", "Cone", "Torus", "Pyramid", "Disc"];
export const SHAPE_LABEL: Record<Shape, string> = {
  Cube: "Cube",
  Sphere: "Sphère",
  Cylinder: "Cylindre",
  Cone: "Cône",
  Torus: "Anneau",
  Pyramid: "Pyramide",
  Disc: "Disque",
};
export const SHAPE_COLOR: Record<Shape, Rgb> = {
  Cube: [235, 180, 52],
  Sphere: [64, 140, 230],
  Cylinder: [70, 170, 90],
  Cone: [235, 110, 60],
  Torus: [220, 80, 120],
  Pyramid: [150, 100, 220],
  Disc: [200, 200, 205],
};

export type AssetKind = "Model" | "Image" | "Audio" | "Video" | "Sequence" | "Font";
export const ASSET_KINDS: readonly AssetKind[] = ["Model", "Image", "Audio", "Video", "Sequence", "Font"];

/** Planche d'images d'une animation (GIF/WebP convertis à l'import) : images rangées en grille, de gauche à droite puis de haut en bas. */
export interface SpriteSheet {
  cols: number;
  rows: number;
  frames: number;
  /** Durée de chaque image en millisecondes. */
  delays: number[];
  /** Taille d'une image en pixels (sert au rapport largeur/hauteur). */
  width: number;
  height: number;
}

export interface Asset {
  id: number;
  name: string;
  /** Nom du fichier dans le dossier `assets/` du projet. */
  file: string;
  kind: AssetKind;
  /** Vidéo : seconde version pour Safari/iPhone (HEVC avec transparence, .mov/.mp4). */
  alt?: string;
  /** Suite d'images : description de la planche. */
  sheet?: SpriteSheet;
  /** Image repère : fichier de suivi compilé (.mind, MindAR) à partir de cette image. */
  target?: string;
}

/**
 * Dispositions d'un mur de phrases. « Globe » : la bande des Tropiques. « Cube » : les tours arrêtées à une hauteur,
 * remplies d'une sélection de phrases qui change à intervalle régulier. « Tree » : un arbre où chaque phrase pend en
 * bande verticale.
 */
export type WallLayout = "Towers" | "Rug" | "Globe" | "Cube" | "Orb" | "Tree";
export const WALL_LAYOUTS: readonly WallLayout[] = ["Towers", "Rug", "Globe", "Cube", "Orb", "Tree"];
export const WALL_LAYOUT_LABEL: Record<WallLayout, string> = { Towers: "Tours", Rug: "Tapis", Globe: "Tropiques", Cube: "Cube", Orb: "Orbe", Tree: "Arbre" };

/** Orbe : une catégorie de phrases (valeur du champ `group`) et la couleur de son territoire. */
export interface OrbColor {
  key: string;
  color: Rgb;
}

/**
 * Mur de phrases : des bandes de texte qui défilent, placées automatiquement selon une disposition. Les phrases sont
 * saisies à la main ou lues dans une source de données (liste JSON), relue en direct quand elle change.
 */
export interface WallSettings {
  layout: WallLayout;
  /** Phrases saisies : affichées sans source, ou tant que la source ne répond pas. */
  texts: string[];
  /**
   * Adresse d'une liste JSON (textes, ou objets qui contiennent le texte, et au besoin son tracé `line` : voir
   * PhraseLine dans wall-layout.ts) ; "" : pas de source.
   */
  source: string;
  /** Champ du texte dans chaque objet de la liste (ex. « inputText ») ; "" : le premier texte trouvé. */
  field: string;
  /** Adresse d'un flux d'événements (SSE) : chaque événement nommé dans `events` fait relire la liste ; "" : aucun. */
  live: string;
  /** Événements qui font relire la liste (vide : les messages sans nom). */
  events: string[];
  /** Relecture régulière de la source, en secondes (0 : jamais). */
  refresh: number;
  /** Police : id d'un fichier police du projet (0 : celle de l'appli). */
  font: number;
  /** Capitales du texte d'origine en couleurs inversées, dans un rectangle plein. */
  knockout: boolean;
  /** Défilement, en centièmes de la taille des lettres par seconde (50 : une demi-lettre par seconde ; 0 : fixe). */
  speed: number;
  /** Tours : nombre de tours. */
  towers: number;
  /** Tours : distance entre le centre et chaque tour, en mètres. */
  spacing: number;
  /** Tours : largeur d'une tour (côté du prisme), en mètres. */
  width: number;
  /** Tapis : largeur visée des rangées, en mètres. */
  rugWidth: number;
  /** Tapis : hauteur des phrases (profondeur d'une rangée), en mètres, la même pour toutes. */
  rugRow: number;
  /** Tapis et Tropiques : brique la plus longue, en hauteurs de phrase (une phrase plus longue défile dans sa brique). */
  rugMax: number;
  /** Tapis : bords irréguliers, décalage au hasard du début et de la fin des rangées, en mètres. */
  rugEdge: number;
  /** Tropiques : diamètre de la sphère invisible, en mètres (les phrases se resserrent pour toutes y tenir). */
  globeDiameter: number;
  /** Tropiques : hauteur du bas de la sphère au-dessus du sol, en mètres. */
  globeLift: number;
  /** Tropiques : rotation de la sphère, en tours par minute (0 : fixe). */
  globeSpin: number;
  /** Cube : hauteur des tours, en mètres (les phrases qui y tiennent, ajustées pour l'atteindre pile). */
  cubeHeight: number;
  /** Cube : durée d'une sélection de phrases, en secondes, avant la suivante. */
  cubeHold: number;
  /**
   * Orbe : champ de la catégorie dans chaque objet de la liste (ex. « script ») ; chaque catégorie a son territoire
   * coloré, qui grandit avec son nombre de phrases. "" : une seule catégorie.
   */
  group: string;
  /**
   * Orbe : catégories dans l'ordre (place de leur territoire sur la sphère) et leurs couleurs ; vide : celles de la
   * source, dans l'ordre où elles arrivent, en couleurs réparties sur le cercle chromatique.
   */
  palette: OrbColor[];
  /** Orbe : densité des particules (2,5 : environ 94 000 particules ; elles grossissent quand la densité baisse). */
  orbDensity: number;
  /** Orbe : taille, opacité des particules et bord renforcé, en multiples de la sphère de référence. */
  orbSize: number;
  orbAlpha: number;
  orbRim: number;
  /** Orbe : sphère sombre intérieure, opacité au centre (0 : aucune), rayon (part de l'orbe), bord adouci (part du rayon). */
  orbCore: number;
  orbCoreRadius: number;
  orbCoreSoft: number;
  /** Orbe : opacité du halo de la couleur dominante (0 : aucun). */
  orbHalo: number;
  /** Arbre : forme (un numéro, un arbre) ; 0 : une forme au hasard à chaque ouverture. */
  treeSeed: number;
  /** Arbre : hauteur du texte des bandes, en mètres (une bande est longue comme sa phrase). */
  treeLine: number;
  /** Arbre : secondes entre deux phrases qui se déroulent, à l'ouverture. */
  treePace: number;
  /**
   * Arbre, phrases trop longues pour lui : une branche maîtresse monte assez haut (« Branch »), ou la bande pend
   * jusqu'au sol et s'y couche en boucle (« Ground »).
   */
  treeLong: "Branch" | "Ground";
  /** Nombre maximal de phrases affichées (0 : toutes, sans limite). */
  max: number;
  /**
   * Nom de la source qui fournit les phrases quand un plugin l'a réglée (son nom affiché) : les phrases sont alors
   * seulement importées de cette source, rien ne se saisit ni ne se règle à la main ; "" : mur ordinaire.
   */
  provider: string;
}

/**
 * Clé de `userData` de la scène three.js : vraie quand l'image de la caméra est derrière la scène (réalité augmentée),
 * quel que soit le moteur qui la dessine (8th Wall, WebXR, caméra + gyroscope, image repère). Posée par le lecteur.
 */
export const CAMERA_FEED = "cameraFeed";

/** Catégories de l'orbe, au plus. */
export const ORB_PALETTE_MAX = 40;

/** Phrases saisies à la main, au plus (les phrases d'une source ne sont pas limitées). */
export const WALL_TYPED_MAX = 300;

export const WALL_LIMITS = {
  towers: [1, 8],
  spacing: [0, 20],
  width: [0.1, 10],
  rugWidth: [0.5, 30],
  rugRow: [0.03, 1],
  rugMax: [2.5, 40],
  rugEdge: [0, 5],
  globeDiameter: [0.3, 20],
  globeLift: [0, 20],
  globeSpin: [0, 30],
  cubeHeight: [0.5, 20],
  cubeHold: [5, 600],
  orbDensity: [0.5, 4],
  orbSize: [0.3, 5],
  orbAlpha: [0.3, 4],
  orbRim: [0, 3],
  orbCore: [0, 0.8],
  orbCoreRadius: [0.3, 1],
  orbCoreSoft: [0, 1],
  orbHalo: [0, 0.8],
  treeSeed: [0, 999],
  treeLine: [0.02, 0.3],
  treePace: [0, 5],
  speed: [0, 500],
  max: [0, 100000],
  refresh: [0, 3600],
} as const;

export const defaultWall = (): WallSettings => ({
  layout: "Towers",
  texts: ["Votre phrase ici", "Une AUTRE phrase", "Encore une phrase", "La DERNIÈRE phrase"],
  source: "",
  field: "",
  live: "",
  events: [],
  refresh: 0,
  font: 0,
  knockout: true,
  speed: 50,
  towers: 4,
  spacing: 1,
  width: 1,
  rugWidth: 7.5,
  rugRow: 0.15,
  rugMax: 10,
  rugEdge: 1,
  globeDiameter: 2.5,
  globeLift: 0.5,
  globeSpin: 1.2,
  cubeHeight: 3,
  cubeHold: 20,
  group: "",
  palette: [],
  orbDensity: 2.5,
  orbSize: 1.5,
  orbAlpha: 1.5,
  orbRim: 1.5,
  orbCore: 0.25,
  orbCoreRadius: 0.75,
  orbCoreSoft: 0.75,
  orbHalo: 0.25,
  treeSeed: 0,
  treeLine: 0.05,
  treePace: 0.25,
  treeLong: "Branch",
  max: 80,
  provider: "",
});

export type NodeKind =
  | { Shape: Shape }
  | { Model: { asset: number } }
  | { Image: { asset: number } }
  | { Video: { asset: number } }
  | { Sequence: { asset: number } }
  | { Text: { text: string } }
  | { Wall: WallSettings };

/** Lecture des médias animés (vidéo, suite d'images, animation d'un modèle). */
export interface MediaSettings {
  /** Démarre dès l'ouverture de la scène. */
  autoplay: boolean;
  loop: boolean;
  /** Vidéo : avec le son (le navigateur exige alors un geste du visiteur, fait au bouton « Démarrer »). */
  sound: boolean;
}

export const defaultMedia = (): MediaSettings => ({ autoplay: true, loop: true, sound: false });

export interface SceneNode {
  id: number;
  name: string;
  kind: NodeKind;
  /** Position en mètres (Y vers le haut, l'ancrage est l'origine). */
  pos: Vec3;
  /** Rotation en degrés (ordre XYZ). */
  rot: Vec3;
  scale: Vec3;
  color: Rgb;
  visible: boolean;
  cast_shadows: boolean;
  locked: boolean;
  media: MediaSettings;
}

export type TriggerKind = "Start" | "Tap" | "ProximityEnter" | "ProximityExit";
export const TRIGGERS: readonly TriggerKind[] = ["Start", "Tap", "ProximityEnter", "ProximityExit"];
export const TRIGGER_LABEL: Record<TriggerKind, string> = {
  Start: "Début",
  Tap: "Appuyer",
  ProximityEnter: "Entrer dans la zone de proximité",
  ProximityExit: "Sortir de la zone de proximité",
};

export interface Trigger {
  kind: TriggerKind;
  /** Objet écouté (appui, proximité). 0 = l'objet du comportement. */
  target: number;
  /** Distance de proximité en mètres. */
  distance: number;
  /** « Autoriser le redéclenchement ». */
  restart: boolean;
  /** « Ignorer si masqué ». */
  bypass_if_hidden: boolean;
}

export type ActionKind =
  | "Move"
  | "Rotate"
  | "Scale"
  | "Spin"
  | "Bounce"
  | "Orbit"
  | "Show"
  | "Hide"
  | "Wait"
  | "MoveTo"
  | "Follow"
  | "Aim"
  | "PlayAudio"
  | "PlayAnimation"
  | "OpenUrl"
  | "ChangeScene";
export const ACTIONS: readonly ActionKind[] = [
  "Move",
  "Rotate",
  "Scale",
  "Spin",
  "Bounce",
  "Orbit",
  "Show",
  "Hide",
  "Wait",
  "MoveTo",
  "Follow",
  "Aim",
  "PlayAudio",
  "PlayAnimation",
  "OpenUrl",
  "ChangeScene",
];
export const ACTION_LABEL: Record<ActionKind, string> = {
  Move: "Déplacer",
  Rotate: "Rotation",
  Scale: "Redimensionner",
  Spin: "Faire tourner",
  Bounce: "Rebond",
  Orbit: "Orbite",
  Show: "Afficher",
  Hide: "Masquer",
  Wait: "Attendre",
  MoveTo: "Déplacer vers",
  Follow: "Suivre",
  Aim: "Viser",
  PlayAudio: "Lire le son",
  PlayAnimation: "Lire l'animation",
  OpenUrl: "Ouvrir l'URL",
  ChangeScene: "Changer la scène",
};
/** Actions immédiates (pas de durée). */
export const INSTANT_ACTIONS: ReadonlySet<ActionKind> = new Set(["PlayAudio", "PlayAnimation", "OpenUrl", "ChangeScene"]);
/** Actions qui se répètent (nombre de lectures). */
export const COUNTED_ACTIONS: ReadonlySet<ActionKind> = new Set(["Move", "Rotate", "Scale", "Spin", "Bounce", "Orbit"]);

export type Easing = "Linear" | "EaseIn" | "EaseOut" | "EaseInOut";
export const EASINGS: readonly Easing[] = ["Linear", "EaseIn", "EaseOut", "EaseInOut"];
export const EASING_LABEL: Record<Easing, string> = {
  Linear: "Linéaire",
  EaseIn: "Progressif",
  EaseOut: "Dégressif",
  EaseInOut: "Lissage entrée-sortie",
};

export type Effect = "None" | "Fade" | "Scale" | "FadeAndScale";
export const EFFECTS: readonly Effect[] = ["None", "Fade", "Scale", "FadeAndScale"];
export const EFFECT_LABEL: Record<Effect, string> = {
  None: "Sans",
  Fade: "Fondu",
  Scale: "Mise à l'échelle",
  FadeAndScale: "Fondu et mise à l'échelle",
};

export type Axis = "X" | "Y" | "Z";
export const AXES: readonly Axis[] = ["X", "Y", "Z"];

export interface Action {
  kind: ActionKind;
  /** Objet animé. 0 = l'objet du comportement. */
  subject: number;
  /** Secondes. */
  duration: number;
  /** Secondes avant le départ. */
  delay: number;
  easing: Easing;
  /** Nombre de lectures ; 0 = infini. */
  count: number;
  /** « Va-et-vient » : aller et retour dans une même lecture. */
  back_and_forth: boolean;
  /** Démarre avec l'action précédente au lieu d'après. */
  with_previous: boolean;
  /** Déplacer : décalage en cm. Rotation : tangage/lacet/roulis en degrés. */
  vec: Vec3;
  /** Redimensionner : multiplicateur. Rebond : hauteur en cm. Déplacer vers/Suivre : distance gardée en cm. Son : volume 0..1. */
  amount: number;
  /** Rebond : nombre de rebonds. */
  rebounds: number;
  axis: Axis;
  reverse: boolean;
  /** Cible de Déplacer vers / Suivre / Viser / Orbite ; 0 = la caméra du visiteur (ou l'ancrage pour l'orbite). */
  target: number;
  effect: Effect;
  /** Viser : garder l'objet droit (« Préserver l'axe vertical »). */
  billboard: boolean;
  url: string;
  asset: number;
  scene: number;
  /** Lire l'animation : numéro de l'animation du modèle (0 = la première) ; sans effet pour une vidéo ou une suite d'images. */
  clip: number;
}

export interface Behavior {
  id: number;
  name: string;
  /** Objet auquel appartient le comportement. */
  owner: number;
  enabled: boolean;
  trigger: Trigger;
  actions: Action[];
  /** Nombre de lectures de toute la séquence ; 0 = infini (« Reproduire »). */
  repeat: number;
}

export interface Scene {
  id: number;
  name: string;
  anchor: AnchorKind;
  /** Ancrage image : id du fichier de l'image repère. */
  anchor_image: number;
  /** Ancrage image : largeur réelle de l'image imprimée, en mètres. */
  anchor_size: number;
  /** Ancrage géolocalisé : latitude, longitude. */
  geo: [number, number];
  /** Ancrage géolocalisé : rayon (m) autour du lieu dans lequel la scène apparaît (absent : GEO_RADIUS). */
  geo_radius?: number;
  /** Ancrage géolocalisé : direction (degrés depuis le nord) vers laquelle regarde le fond de la scène (axe -Z). */
  geo_heading?: number;
  /**
   * Scène au sol, au mur ou géolocalisée : « Point de vue fixe » (true) au lieu de « Se déplacer autour » (absent).
   * Le lecteur suit alors seulement l'orientation du téléphone (caméra + gyroscope), sans suivi du sol : plus stable,
   * mais la scène avance avec le visiteur s'il marche.
   */
  fixed_view?: boolean;
  nodes: SceneNode[];
  behaviors: Behavior[];
}

export interface PublishSettings {
  /** Ancienne adresse publique de l'export (plus utilisée depuis la 0.18.1 ; gardée pour que le format ne change pas). */
  base_url: string;
  /** Identifiant du projet publié sur le serveur de l'appli (absent : pas publié). */
  server_id?: string;
  /** Date de la dernière publication sur le serveur (ISO). */
  published_at?: string;
  /** Identifiant du projet dans le catalogue du template, une fois accepté (lien du lecteur ?p=). */
  catalogue_id?: string;
  /** Données des plugins de publication, par identifiant de plugin (chaque plugin lit et vérifie les siennes). */
  plugins?: Record<string, JsonValue>;
}

/** Site qui reçoit les photos du lecteur (bouton « Publier » après une photo). */
export interface PhotoPost {
  /** Adresse https qui reçoit le formulaire : photo, pseudo, lat, lng (si le visiteur l'accepte), clientUploadId, capturedAt. */
  url: string;
  /** Nom du site, montré au visiteur (« Publier sur … »). */
  name: string;
}

/** Photos prises dans le lecteur ; absent : format de l'écran, rien n'est envoyé. */
export interface PhotoSettings {
  /** Photo carrée (le centre de l'écran) au lieu du format de l'écran. */
  square?: boolean;
  /** Le visiteur peut publier sa photo sur ce site, avec un pseudo et sa position s'il le veut. */
  post?: PhotoPost;
}

/** Lien de retour vers un site, dans la barre du lecteur (« ‹ libellé »). */
export interface BackLink {
  /** Adresse https ouverte dans le même onglet. */
  url: string;
  /** Texte du bouton (le nom du site). */
  label: string;
}

/** Réglages du lecteur pour ce projet ; absent : rien de plus que d'habitude. */
export interface ViewerSettings {
  /** Menu des scènes : le visiteur passe d'une scène à l'autre sans quitter la réalité augmentée (la scène reste posée). */
  scenes?: boolean;
  /** Bouton de retour vers un site. */
  back?: BackLink;
}

export interface Project {
  format: string;
  name: string;
  /** Auteur du projet (élève, créateur) ; absent des projets Studio AR et des projets sans auteur. */
  author?: string;
  /** Template de l'éditeur qui a créé le projet (pages publiées et liens de test à ses couleurs) ; absent des anciens projets. */
  template?: string;
  /** Cartel (bouton « i » du lecteur) : auteurs, année, promo, liens… (card.ts) ; absent des projets d'avant la 0.27. */
  card?: ProjectCard;
  /** Photos du lecteur (format, publication sur un site) ; absent avant la 0.41. */
  photos?: PhotoSettings;
  /** Lecteur : menu des scènes, lien de retour ; absent avant la 0.44. */
  viewer?: ViewerSettings;
  scenes: Scene[];
  assets: Asset[];
  next_id: number;
  publish: PublishSettings;
}

/** Valeurs de départ d'une nouvelle action. */
export function newAction(kind: ActionKind): Action {
  const a: Action = {
    kind,
    subject: 0,
    duration: 1,
    delay: 0,
    easing: "EaseInOut",
    count: 1,
    back_and_forth: false,
    with_previous: false,
    vec: [0, 0, 0],
    amount: 1,
    rebounds: 3,
    axis: "Y",
    reverse: false,
    target: 0,
    effect: "Fade",
    billboard: true,
    url: "",
    asset: 0,
    scene: 0,
    clip: 0,
  };
  switch (kind) {
    case "Move":
      a.vec = [0, 20, 0];
      break;
    case "Rotate":
      a.vec = [0, 90, 0];
      break;
    case "Scale":
      a.amount = 1.5;
      break;
    case "Spin":
      a.easing = "Linear";
      a.duration = 2;
      break;
    case "Bounce":
      a.amount = 20;
      a.easing = "Linear";
      break;
    case "Orbit":
      a.duration = 4;
      a.easing = "Linear";
      break;
    case "Show":
    case "Hide":
    case "Aim":
      a.duration = 0.5;
      break;
    case "MoveTo":
      a.amount = 10;
      a.duration = 2;
      break;
    case "Follow":
      a.amount = 30;
      a.duration = 5;
      break;
    case "OpenUrl":
      a.url = "https://";
      break;
    default:
      break;
  }
  return a;
}

export function newTrigger(kind: TriggerKind): Trigger {
  return { kind, target: 0, distance: 1, restart: kind !== "Start", bypass_if_hidden: false };
}

/** Auteur nettoyé (espaces retirés, longueur bornée) ; "" s'il n'y en a pas. */
export const cleanAuthor = (a: string): string => a.trim().replace(/\s+/g, " ").slice(0, AUTHOR_MAX);

export function newProject(name: string, anchor: AnchorKind = "Horizontal", author = ""): Project {
  const p: Project = {
    format: FORMAT,
    name,
    scenes: [{ id: 1, name: "Scène 1", anchor, anchor_image: 0, anchor_size: DEFAULT_ANCHOR_SIZE, geo: [48.8584, 2.2945], nodes: [], behaviors: [] }],
    assets: [],
    next_id: 2,
    publish: { base_url: "" },
  };
  const a = cleanAuthor(author);
  if (a) p.author = a;
  return p;
}

/** Range le cartel dans le projet ; l'auteur (accueil, anciennes versions) suit la liste des auteurs. */
export function setProjectCard(p: Project, card: ProjectCard): void {
  p.card = card;
  const a = cleanAuthor(authorsLabel(card.authors.map((x) => x.name)));
  if (a) p.author = a;
  else delete p.author;
}

export function newId(p: Project): number {
  const id = p.next_id;
  p.next_id += 1;
  return id;
}

/**
 * Déplace une scène à la place `to` (0 = première) dans l'ordre des scènes. Les actions « Changer de scène »
 * visent la scène par son identifiant : elles ne changent pas. Rend faux si rien ne bouge.
 */
export function moveScene(p: Project, id: number, to: number): boolean {
  const from = p.scenes.findIndex((s) => s.id === id);
  const [scene] = from < 0 ? [] : p.scenes.splice(from, 1);
  if (!scene) return false;
  const at = Math.max(0, Math.min(p.scenes.length, Math.round(to)));
  p.scenes.splice(at, 0, scene);
  return at !== from;
}

export function makeNode(p: Project, kind: NodeKind, name: string, pos: Vec3, color: Rgb): SceneNode {
  return { id: newId(p), name, kind, pos, rot: [0, 0, 0], scale: [1, 1, 1], color, visible: true, cast_shadows: true, locked: false, media: defaultMedia() };
}

export function findAsset(p: Project, id: number): Asset | undefined {
  return p.assets.find((a) => a.id === id);
}

/** Rayon d'apparition d'une scène géolocalisée, en mètres. */
export const geoRadius = (s: Scene): number => s.geo_radius ?? GEO_RADIUS;
/** Direction (degrés depuis le nord) vers laquelle regarde le fond d'une scène géolocalisée. */
export const geoHeading = (s: Scene): number => s.geo_heading ?? 0;
/** Scène vue d'un point de vue fixe (caméra + gyroscope) ; jamais pour une scène ancrée sur une image. */
export const isFixedView = (s: Scene): boolean => s.anchor !== "Image" && s.fixed_view === true;

export function nodeAssetId(k: NodeKind): number | null {
  if ("Model" in k) return k.Model.asset;
  if ("Image" in k) return k.Image.asset;
  if ("Video" in k) return k.Video.asset;
  if ("Sequence" in k) return k.Sequence.asset;
  return null;
}

/** Police utilisée par un objet (mur de phrases) ; null s'il n'en a pas. */
export function nodeFontId(k: NodeKind): number | null {
  return "Wall" in k && k.Wall.font ? k.Wall.font : null;
}

/** Objet dont le contenu peut s'animer (vidéo, suite d'images, modèle avec animations). */
export function isAnimatable(k: NodeKind): boolean {
  return "Video" in k || "Sequence" in k || "Model" in k;
}

// ---------- lecture d'un fichier de projet, .ar ou ancien project.json (validation sans dépendance) ----------

export class ProjectFormatError extends Error {}

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown, d: number): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
const str = (v: unknown, d: string): string => (typeof v === "string" ? v : d);
const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : d);
const oneOf = <T extends string>(v: unknown, all: readonly T[], d: T): T => (all.find((x) => x === v) ?? d);
const vec3 = (v: unknown, d: Vec3): Vec3 => (Array.isArray(v) && v.length === 3 ? [num(v[0], d[0]), num(v[1], d[1]), num(v[2], d[2])] : [...d]);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? (v as unknown[]) : []);
/** Couleur 0–255 (blanc si illisible). */
function rgbOf(v: unknown): Rgb {
  const [r, g, b] = vec3(v, [255, 255, 255]);
  const c = (x: number) => Math.round(Math.min(255, Math.max(0, x)));
  return [c(r), c(g), c(b)];
}

function parseWall(v: Json): WallSettings {
  const d = defaultWall();
  const lim = (x: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, x));
  const strings = (x: unknown, max: number, len: number) => arr(x).filter((t): t is string => typeof t === "string").map((t) => t.slice(0, len)).slice(0, max);
  return {
    layout: oneOf(v.layout, WALL_LAYOUTS, d.layout),
    texts: Array.isArray(v.texts) ? strings(v.texts, WALL_TYPED_MAX, 300) : d.texts,
    source: str(v.source, d.source).slice(0, 500),
    field: str(v.field, d.field).slice(0, 80),
    live: str(v.live, d.live).slice(0, 500),
    events: strings(v.events, 10, 60),
    refresh: lim(num(v.refresh, d.refresh), WALL_LIMITS.refresh),
    font: num(v.font, d.font),
    knockout: bool(v.knockout, d.knockout),
    speed: lim(num(v.speed, d.speed), WALL_LIMITS.speed),
    towers: Math.round(lim(num(v.towers, d.towers), WALL_LIMITS.towers)),
    spacing: lim(num(v.spacing, d.spacing), WALL_LIMITS.spacing),
    width: lim(num(v.width, d.width), WALL_LIMITS.width),
    rugWidth: lim(num(v.rugWidth, d.rugWidth), WALL_LIMITS.rugWidth),
    rugRow: lim(num(v.rugRow, d.rugRow), WALL_LIMITS.rugRow),
    rugMax: lim(num(v.rugMax, d.rugMax), WALL_LIMITS.rugMax),
    rugEdge: lim(num(v.rugEdge, d.rugEdge), WALL_LIMITS.rugEdge),
    globeDiameter: lim(num(v.globeDiameter, d.globeDiameter), WALL_LIMITS.globeDiameter),
    globeLift: lim(num(v.globeLift, d.globeLift), WALL_LIMITS.globeLift),
    globeSpin: lim(num(v.globeSpin, d.globeSpin), WALL_LIMITS.globeSpin),
    cubeHeight: lim(num(v.cubeHeight, d.cubeHeight), WALL_LIMITS.cubeHeight),
    cubeHold: lim(num(v.cubeHold, d.cubeHold), WALL_LIMITS.cubeHold),
    group: str(v.group, d.group).slice(0, 80),
    palette: arr(v.palette)
      .flatMap((c) => (isObj(c) && typeof c.key === "string" ? [{ key: c.key.slice(0, 40), color: rgbOf(c.color) }] : []))
      .slice(0, ORB_PALETTE_MAX),
    orbDensity: lim(num(v.orbDensity, d.orbDensity), WALL_LIMITS.orbDensity),
    orbSize: lim(num(v.orbSize, d.orbSize), WALL_LIMITS.orbSize),
    orbAlpha: lim(num(v.orbAlpha, d.orbAlpha), WALL_LIMITS.orbAlpha),
    orbRim: lim(num(v.orbRim, d.orbRim), WALL_LIMITS.orbRim),
    orbCore: lim(num(v.orbCore, d.orbCore), WALL_LIMITS.orbCore),
    orbCoreRadius: lim(num(v.orbCoreRadius, d.orbCoreRadius), WALL_LIMITS.orbCoreRadius),
    orbCoreSoft: lim(num(v.orbCoreSoft, d.orbCoreSoft), WALL_LIMITS.orbCoreSoft),
    orbHalo: lim(num(v.orbHalo, d.orbHalo), WALL_LIMITS.orbHalo),
    treeSeed: Math.round(lim(num(v.treeSeed, d.treeSeed), WALL_LIMITS.treeSeed)),
    treeLine: lim(num(v.treeLine, d.treeLine), WALL_LIMITS.treeLine),
    treePace: lim(num(v.treePace, d.treePace), WALL_LIMITS.treePace),
    treeLong: v.treeLong === "Ground" ? "Ground" : "Branch",
    max: Math.round(lim(num(v.max, d.max), WALL_LIMITS.max)),
    provider: str(v.provider, d.provider).slice(0, 60),
  };
}

function parseKind(v: unknown): NodeKind {
  if (isObj(v)) {
    if (isObj(v.Wall)) return { Wall: parseWall(v.Wall) };
    if (typeof v.Shape === "string") return { Shape: oneOf(v.Shape, SHAPES, "Cube") };
    if (isObj(v.Model)) return { Model: { asset: num(v.Model.asset, 0) } };
    if (isObj(v.Image)) return { Image: { asset: num(v.Image.asset, 0) } };
    if (isObj(v.Video)) return { Video: { asset: num(v.Video.asset, 0) } };
    if (isObj(v.Sequence)) return { Sequence: { asset: num(v.Sequence.asset, 0) } };
    if (isObj(v.Text)) return { Text: { text: str(v.Text.text, "") } };
  }
  return { Shape: "Cube" };
}

function parseNode(v: unknown): SceneNode | null {
  if (!isObj(v)) return null;
  return {
    id: num(v.id, 0),
    name: str(v.name, "Objet"),
    kind: parseKind(v.kind),
    pos: vec3(v.pos, [0, 0, 0]),
    rot: vec3(v.rot, [0, 0, 0]),
    scale: vec3(v.scale, [1, 1, 1]),
    color: vec3(v.color, [255, 255, 255]),
    visible: bool(v.visible, true),
    cast_shadows: bool(v.cast_shadows, true),
    locked: bool(v.locked, false),
    media: parseMedia(v.media),
  };
}

function parseMedia(v: unknown): MediaSettings {
  const d = defaultMedia();
  if (!isObj(v)) return d;
  return { autoplay: bool(v.autoplay, d.autoplay), loop: bool(v.loop, d.loop), sound: bool(v.sound, d.sound) };
}

function parseSheet(v: unknown): SpriteSheet | undefined {
  if (!isObj(v)) return undefined;
  const frames = Math.max(1, Math.round(num(v.frames, 1)));
  const delays = arr(v.delays).map((d) => num(d, 100));
  while (delays.length < frames) delays.push(100);
  return { cols: Math.max(1, num(v.cols, 1)), rows: Math.max(1, num(v.rows, 1)), frames, delays: delays.slice(0, frames), width: num(v.width, 1), height: num(v.height, 1) };
}

function parseAction(v: unknown): Action | null {
  if (!isObj(v)) return null;
  const d = newAction(oneOf(v.kind, ACTIONS, "Wait"));
  // « Prendre une photo » (0.22, retirée en 0.23.1 : le lecteur a son déclencheur photo / vidéo) : une attente nulle.
  const removed = v.kind === "TakePhoto";
  return {
    kind: d.kind,
    subject: num(v.subject, d.subject),
    duration: removed ? 0 : num(v.duration, d.duration),
    delay: num(v.delay, d.delay),
    easing: oneOf(v.easing, EASINGS, d.easing),
    count: num(v.count, d.count),
    back_and_forth: bool(v.back_and_forth, d.back_and_forth),
    with_previous: bool(v.with_previous, d.with_previous),
    vec: vec3(v.vec, d.vec),
    amount: num(v.amount, d.amount),
    rebounds: num(v.rebounds, d.rebounds),
    axis: oneOf(v.axis, AXES, d.axis),
    reverse: bool(v.reverse, d.reverse),
    target: num(v.target, d.target),
    effect: oneOf(v.effect, EFFECTS, d.effect),
    billboard: bool(v.billboard, d.billboard),
    url: str(v.url, d.url),
    asset: num(v.asset, d.asset),
    scene: num(v.scene, d.scene),
    clip: num(v.clip, d.clip),
  };
}

function parseBehavior(v: unknown): Behavior | null {
  if (!isObj(v)) return null;
  const t = isObj(v.trigger) ? v.trigger : {};
  const kind = oneOf(t.kind, TRIGGERS, "Start");
  const dt = newTrigger(kind);
  return {
    id: num(v.id, 0),
    name: str(v.name, "Comportement"),
    owner: num(v.owner, 0),
    enabled: bool(v.enabled, true),
    trigger: {
      kind,
      target: num(t.target, dt.target),
      distance: num(t.distance, dt.distance),
      restart: bool(t.restart, dt.restart),
      bypass_if_hidden: bool(t.bypass_if_hidden, dt.bypass_if_hidden),
    },
    actions: arr(v.actions).map(parseAction).filter((a): a is Action => a !== null),
    repeat: num(v.repeat, 1),
  };
}

function parseScene(v: unknown): Scene | null {
  if (!isObj(v)) return null;
  const geo = arr(v.geo);
  const s: Scene = {
    id: num(v.id, 0),
    name: str(v.name, "Scène"),
    anchor: oneOf(v.anchor, ANCHORS, "Horizontal"),
    anchor_image: num(v.anchor_image, 0),
    anchor_size: Math.min(10, Math.max(0.02, num(v.anchor_size, DEFAULT_ANCHOR_SIZE))),
    geo: [num(geo[0], 48.8584), num(geo[1], 2.2945)],
    nodes: arr(v.nodes).map(parseNode).filter((n): n is SceneNode => n !== null),
    behaviors: arr(v.behaviors).map(parseBehavior).filter((b): b is Behavior => b !== null),
  };
  if (typeof v.geo_radius === "number" && Number.isFinite(v.geo_radius)) s.geo_radius = Math.min(1000, Math.max(5, v.geo_radius));
  if (typeof v.geo_heading === "number" && Number.isFinite(v.geo_heading)) s.geo_heading = ((v.geo_heading % 360) + 360) % 360;
  if (v.fixed_view === true) s.fixed_view = true;
  return s;
}

function parseAsset(v: unknown): Asset | null {
  if (!isObj(v) || typeof v.file !== "string") return null;
  const a: Asset = { id: num(v.id, 0), name: str(v.name, v.file), file: v.file, kind: oneOf(v.kind, ASSET_KINDS, "Model") };
  if (typeof v.alt === "string" && v.alt) a.alt = v.alt;
  const sheet = parseSheet(v.sheet);
  if (sheet) a.sheet = sheet;
  if (typeof v.target === "string" && v.target) a.target = v.target;
  return a;
}

/** Valeur JSON raisonnable (8 niveaux au plus) : rien d'autre ne va dans les données d'un plugin. */
function isJson(v: unknown, depth: number): v is JsonValue {
  if (v === null || typeof v === "string" || typeof v === "boolean") return true;
  if (typeof v === "number") return Number.isFinite(v);
  if (depth >= 8 || typeof v !== "object") return false;
  return Array.isArray(v) ? v.every((x) => isJson(x, depth + 1)) : Object.values(v).every((x) => isJson(x, depth + 1));
}

/** Réglages des photos ; null s'il n'y a rien à garder (format de l'écran, pas d'envoi). */
export function parsePhotos(v: unknown): PhotoSettings | null {
  if (!isObj(v)) return null;
  const out: PhotoSettings = {};
  if (v.square === true) out.square = true;
  const post = v.post;
  if (isObj(post) && typeof post.url === "string" && post.url.length <= 300 && /^https:\/\/[^\s/]+\/\S*$/.test(post.url)) {
    out.post = { url: post.url, name: str(post.name, "").trim().slice(0, 40) || new URL(post.url).hostname };
  }
  return out.square || out.post ? out : null;
}

/** Réglages du lecteur ; null s'il n'y a rien à garder. */
export function parseViewer(v: unknown): ViewerSettings | null {
  if (!isObj(v)) return null;
  const out: ViewerSettings = {};
  if (v.scenes === true) out.scenes = true;
  const b = v.back;
  if (isObj(b) && typeof b.url === "string" && b.url.length <= 300 && /^https:\/\/[^\s/]+(\/\S*)?$/.test(b.url)) {
    out.back = { url: b.url, label: str(b.label, "").trim().slice(0, 30) || new URL(b.url).hostname };
  }
  return out.scenes || out.back ? out : null;
}

function parsePublish(v: unknown): PublishSettings {
  const p: PublishSettings = { base_url: isObj(v) ? str(v.base_url, "") : "" };
  if (isObj(v) && typeof v.server_id === "string" && /^[a-z0-9]{10}$/.test(v.server_id)) p.server_id = v.server_id;
  if (isObj(v) && typeof v.published_at === "string" && v.published_at) p.published_at = v.published_at;
  if (isObj(v) && typeof v.catalogue_id === "string" && /^[a-z0-9]{10}$/.test(v.catalogue_id)) p.catalogue_id = v.catalogue_id;
  const plugins = isObj(v) ? v.plugins : null;
  if (isObj(plugins)) {
    const kept: Record<string, JsonValue> = {};
    for (const [id, data] of Object.entries(plugins)) if (PLUGIN_ID.test(id) && id.length <= 64 && isJson(data, 0)) kept[id] = data;
    if (Object.keys(kept).length) p.plugins = kept;
  }
  return p;
}

/** Lit un fichier de projet (.ar, ou project.json d'AR et de Studio AR). Les champs manquants prennent leur valeur par défaut. */
export function parseProject(raw: unknown): Project {
  if (!isObj(raw)) throw new ProjectFormatError("Ce fichier n'est pas un projet.");
  const format = str(raw.format, "");
  if (format !== FORMAT && !LEGACY_FORMATS.includes(format)) throw new ProjectFormatError(`Format de projet inconnu : « ${format || "aucun"} ».`);
  const scenes = arr(raw.scenes).map(parseScene).filter((s): s is Scene => s !== null);
  if (scenes.length === 0) throw new ProjectFormatError("Le projet ne contient aucune scène.");
  const p: Project = {
    format: FORMAT,
    name: str(raw.name, "Projet"),
    scenes,
    assets: arr(raw.assets).map(parseAsset).filter((a): a is Asset => a !== null),
    next_id: num(raw.next_id, 1),
    publish: parsePublish(raw.publish),
  };
  const author = cleanAuthor(str(raw.author, ""));
  if (author) p.author = author;
  if (typeof raw.template === "string" && THEME_ID.test(raw.template)) p.template = raw.template;
  const card = parseCard(raw.card);
  if (card) p.card = card;
  const photos = parsePhotos(raw.photos);
  if (photos) p.photos = photos;
  const viewer = parseViewer(raw.viewer);
  if (viewer) p.viewer = viewer;
  // next_id doit rester au-dessus de tous les identifiants utilisés.
  let max = 0;
  for (const s of p.scenes) {
    max = Math.max(max, s.id, ...s.nodes.map((n) => n.id), ...s.behaviors.map((b) => b.id));
  }
  for (const a of p.assets) max = Math.max(max, a.id);
  p.next_id = Math.max(p.next_id, max + 1);
  return p;
}

/** Contenu de scene.json, la scène lue par le lecteur (lien de test, projet publié). */
export interface SceneDocument {
  /** En-tête (core/scene-doc.ts) : "ar-scene", version du format, template du projet. Absent avant la 0.32. */
  format?: string;
  version?: number;
  template?: string;
  fit_size: number;
  project: Project;
  /** Version Quick Look de la première scène (fichier .usdz), si elle a été exportée. */
  quicklook?: string;
}
