// En-tête de scene.json : ce qui permet au lecteur d'un template (un seul par template, à une adresse fixe) de
// reconnaître un projet fait avec ce template, où qu'il soit hébergé (bucket S3, FTP, autre hébergeur), et à l'annuaire de vérifier
// qu'il est accessible.
//   format    toujours "ar-scene" : c'est bien un projet de l'éditeur
//   version   version du format ; le lecteur refuse un format plus récent que lui
//   template  template du projet (thème de l'éditeur qui l'a créé)
// Les scene.json d'avant la 0.32 n'ont pas d'en-tête : version 0, template du projet (`project.template`), à défaut le
// template par défaut.

export const SCENE_FORMAT = "ar-scene";
/** 1 : premier format avec en-tête (0.32). */
export const SCENE_VERSION = 1;

const THEME_ID = /^[a-z0-9][a-z0-9-]{0,31}$/;

export interface SceneHeader {
  format: typeof SCENE_FORMAT;
  version: number;
  template: string;
}

export const sceneHeader = (template: string): SceneHeader => ({ format: SCENE_FORMAT, version: SCENE_VERSION, template });

const get = (o: unknown, k: string): unknown => (typeof o === "object" && o !== null && !Array.isArray(o) ? Reflect.get(o, k) : undefined);

/**
 * Lit l'en-tête d'un scene.json ; null si ce n'en est pas un (ni en-tête, ni projet). `fallback` : template par défaut,
 * pour un ancien projet qui n'en nomme aucun.
 */
export function readSceneHeader(raw: unknown, fallback: string): { version: number; template: string } | null {
  const project = get(raw, "project");
  const pt = get(project, "template");
  const projectTemplate = typeof pt === "string" && THEME_ID.test(pt) ? pt : "";
  const format = get(raw, "format");
  if (format === undefined) {
    if (typeof project !== "object" || project === null || !Array.isArray(get(project, "scenes"))) return null;
    return { version: 0, template: projectTemplate || fallback };
  }
  const version = get(raw, "version");
  const template = get(raw, "template");
  if (format !== SCENE_FORMAT || typeof version !== "number" || !Number.isInteger(version) || version < 1) return null;
  return { version, template: typeof template === "string" && THEME_ID.test(template) ? template : projectTemplate || fallback };
}

/**
 * Pourquoi le lecteur du template `reader` ne peut pas ouvrir ce scene.json ("" : il peut). `fallback` : template par
 * défaut (voir readSceneHeader).
 */
export function sceneRefusal(raw: unknown, reader: string, fallback: string): string {
  const h = readSceneHeader(raw, fallback);
  if (!h) return "Ce lien ne mène pas à une expérience de réalité augmentée.";
  if (h.template !== reader) return "Cette expérience a été faite avec un autre template : elle ne s'ouvre pas dans ce lecteur.";
  if (h.version > SCENE_VERSION) return "Cette expérience a été faite avec une version plus récente de l'éditeur : rechargez la page.";
  return "";
}
