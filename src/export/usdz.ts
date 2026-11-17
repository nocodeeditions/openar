// Version Quick Look (iPhone/iPad) d'une scène : fichier .usdz ouvert par l'AR native d'iOS.
// Vraie détection du sol ou du mur, mais sans comportements : la scène s'affiche dans son état de départ.
// Les vidéos, suites d'images et textes deviennent des panneaux fixes (première image).

import * as THREE from "three";
import { USDZExporter } from "three/addons/exporters/USDZExporter.js";
import type { Project, Scene } from "../core/model.ts";
import { type AssetUrl, NodeView } from "../core/views.ts";

/** Copie fixe d'une texture (image courante d'une vidéo) ; les autres textures servent telles quelles. */
function stillTexture(t: THREE.Texture): THREE.Texture {
  if (!(t instanceof THREE.VideoTexture)) return t;
  const video: unknown = t.image;
  if (!(video instanceof HTMLVideoElement)) return t;
  const c = document.createElement("canvas");
  c.width = Math.max(1, video.videoWidth);
  c.height = Math.max(1, video.videoHeight);
  c.getContext("2d")?.drawImage(video, 0, 0, c.width, c.height);
  const still = new THREE.CanvasTexture(c);
  still.colorSpace = THREE.SRGBColorSpace;
  return still;
}

/** Quick Look ne connaît que les matériaux « standard » : les panneaux sans éclairage deviennent émissifs. */
function quickLookMaterial(m: unknown): THREE.Material | null {
  if (!(m instanceof THREE.Material)) return null;
  if (!(m instanceof THREE.MeshBasicMaterial)) {
    if (m.side === THREE.DoubleSide) {
      const c = m.clone();
      c.side = THREE.FrontSide;
      return c;
    }
    return m;
  }
  const map = m.map ? stillTexture(m.map) : null;
  if (map && m.map) {
    map.repeat.copy(m.map.repeat);
    map.offset.copy(m.map.offset);
  }
  return new THREE.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: map ? 0xffffff : m.color,
    color: m.color,
    transparent: m.transparent,
    opacity: m.opacity,
    alphaTest: m.alphaTest || (map ? 0.02 : 0),
    // USDZ n'a pas de faces doubles : le panneau se voit de face.
    side: THREE.FrontSide,
    roughness: 1,
    metalness: 0,
  });
}

export async function sceneUsdz(p: Project, scene: Scene, url: AssetUrl): Promise<Blob> {
  const root = new THREE.Scene();
  const views: NodeView[] = [];
  try {
    for (const n of scene.nodes) {
      if (!n.visible) continue;
      const v = await NodeView.build(n, p, url);
      views.push(v);
      v.group.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        // Quick Look a besoin des normales (éclairage) : on les calcule si le modèle n'en a pas.
        const geo: unknown = o.geometry;
        if (geo instanceof THREE.BufferGeometry && !geo.getAttribute("normal")) {
          const withNormals = geo.clone();
          withNormals.computeVertexNormals();
          o.geometry = withNormals;
        }
        const mat: unknown = o.material;
        const list: unknown[] = Array.isArray(mat) ? mat : [mat];
        const converted = list.map(quickLookMaterial).filter((x): x is THREE.Material => x !== null);
        const single = converted[0];
        if (Array.isArray(mat)) o.material = converted;
        else if (single) o.material = single;
        // Les textes restent face à l'avant de la scène (Quick Look ne les tourne pas vers le visiteur).
        if (o.userData.billboard === true) o.quaternion.identity();
      });
      root.add(v.group);
    }
    root.updateMatrixWorld(true);
    const alignment = scene.anchor === "Vertical" ? "vertical" : "horizontal";
    const data = await new USDZExporter().parseAsync(root, {
      ar: { anchoring: { type: "plane" }, planeAnchoring: { alignment } },
      quickLookCompatible: true,
      onlyVisible: true,
      maxTextureSize: 1024,
    });
    return new Blob([data], { type: "model/vnd.usdz+zip" });
  } finally {
    for (const v of views) v.dispose();
  }
}
