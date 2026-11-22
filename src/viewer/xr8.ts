// Moteur 8th Wall (« Distributed Engine Binary » de Niantic Spatial) : vrai suivi du sol (SLAM) dans le navigateur,
// sur iPhone et sur les Android sans WebXR. Licence limitée (gratuite, sans usage payant fondé sur le moteur) : le
// fichier est chargé tel quel depuis jsDelivr, version figée, jamais copié ni modifié (licence, § 1.2), et la page
// affiche la mention demandée (§ 1.3, `XR8_CREDIT`). Le moteur peut cesser d'être fourni : tout échec (chargement,
// caméra refusée, appareil non pris en charge) renvoie au mode caméra + gyroscope.

import * as THREE from "three";

export const XR8_VERSION = "1.0.0";
const XR8_URL = `https://cdn.jsdelivr.net/npm/@8thwall/engine-binary@${XR8_VERSION}/dist/xr.js`;
export const XR8_LICENSE = "https://github.com/8thwall/engine/blob/main/LICENSE";
/**
 * Mention exigée (§ 1.3.1.2), réduite au plus court : auteur, copyright, renvoi à la licence (lien) et absence de
 * garantie.
 */
export const XR8_CREDIT = "8th Wall © 2026 Niantic Spatial, Inc. · Licence XR Engine, sans garantie";

interface XrScene {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
}

/** Module de la chaîne caméra (seuls les rappels utilisés ici). */
export interface XR8Module {
  name: string;
  onStart?: () => void;
  onException?: (error: unknown) => void;
  onCameraStatusChange?: (e: { status: string }) => void;
  /** Après le dessin de chaque image (caméra et scène) : le canevas peut alors être recopié (photo). */
  onRender?: () => void;
}

/** La partie de l'API XR8 dont le lecteur se sert. */
export interface XR8Api {
  addCameraPipelineModules(modules: unknown[]): void;
  clearCameraPipelineModules(): void;
  run(opts: { canvas: HTMLCanvasElement; allowedDevices: string }): void;
  stop(): void;
  GlTextureRenderer: { pipelineModule(): unknown };
  Threejs: { pipelineModule(): unknown; xrScene(): unknown };
  XrController: {
    pipelineModule(): unknown;
    configure(opts: { scale: "responsive" | "absolute"; disableWorldTracking: boolean }): void;
    updateCameraProjectionMatrix(opts: { origin: THREE.Vector3; facing: THREE.Quaternion }): void;
  };
  XrConfig: { device(): { MOBILE: string } };
}

const fn = (o: object, k: string): boolean => typeof Reflect.get(o, k) === "function";
const obj = (o: object, k: string): object | null => {
  const v: unknown = Reflect.get(o, k);
  return typeof v === "object" && v !== null ? v : null;
};

function isXR8(v: unknown): v is XR8Api {
  if (typeof v !== "object" || v === null) return false;
  const tex = obj(v, "GlTextureRenderer");
  const three = obj(v, "Threejs");
  const ctl = obj(v, "XrController");
  const cfg = obj(v, "XrConfig");
  return (
    fn(v, "addCameraPipelineModules") &&
    fn(v, "clearCameraPipelineModules") &&
    fn(v, "run") &&
    fn(v, "stop") &&
    tex !== null &&
    fn(tex, "pipelineModule") &&
    three !== null &&
    fn(three, "pipelineModule") &&
    fn(three, "xrScene") &&
    ctl !== null &&
    fn(ctl, "pipelineModule") &&
    fn(ctl, "configure") &&
    fn(ctl, "updateCameraProjectionMatrix") &&
    cfg !== null &&
    fn(cfg, "device")
  );
}

/** Scène, caméra et rendu créés par le moteur (avec notre three.js) ? */
export function isXrScene(v: unknown): v is XrScene {
  if (typeof v !== "object" || v === null) return false;
  return Reflect.get(v, "scene") instanceof THREE.Scene && Reflect.get(v, "camera") instanceof THREE.PerspectiveCamera && Reflect.get(v, "renderer") instanceof THREE.WebGLRenderer;
}

let loading: Promise<XR8Api> | null = null;

/**
 * Charge le moteur (1 Mo, puis 5,5 Mo pour le suivi du sol). Appelé tôt (affichage du bouton de départ, liste World)
 * pour que tout soit prêt au toucher. `timeoutMs` : au-delà, on renonce (réseau lent) et le lecteur passe au gyroscope.
 */
export function loadXR8(timeoutMs = 30_000): Promise<XR8Api> {
  if (loading) return loading;
  loading = new Promise<XR8Api>((resolve, reject) => {
    // Le module three.js du moteur construit sa scène avec le three.js global : on lui prête le nôtre.
    Reflect.set(window, "THREE", THREE);
    const done = (): void => {
      const x: unknown = Reflect.get(window, "XR8");
      if (isXR8(x)) resolve(x);
      else reject(new Error("8th Wall : moteur chargé mais API inattendue"));
    };
    if (Reflect.get(window, "XR8")) return done();
    window.addEventListener("xrloaded", done, { once: true });
    const s = document.createElement("script");
    s.src = XR8_URL;
    s.async = true;
    s.crossOrigin = "anonymous";
    s.dataset.preloadChunks = "slam";
    s.addEventListener("error", () => reject(new Error("8th Wall : chargement impossible")));
    document.head.appendChild(s);
    window.setTimeout(() => reject(new Error("8th Wall : chargement trop long")), timeoutMs);
  });
  // Un échec n'est pas retenu : la page suivante (ou un nouvel essai) pourra recharger.
  void loading.catch(() => (loading = null));
  return loading;
}
