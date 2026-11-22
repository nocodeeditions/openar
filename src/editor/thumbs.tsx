// Vignettes des fichiers du projet (bibliothèque, calques) : l'image, la première image d'une vidéo ou d'une
// animation, un rendu 3D d'un modèle. Calculées une fois par fichier et gardées en mémoire, en adresses data:
// (elles ne dépendent pas des adresses blob de l'éditeur, libérées à la fermeture du projet).

import * as THREE from "three";
import { useEffect, useState, type ReactNode } from "react";
import { type Asset, defaultMedia, type SceneNode } from "../core/model.ts";
import { addLights, NodeView } from "../core/views.ts";
import type { Editor } from "./state.ts";

const SIZE = 96;
const cache = new Map<string, Promise<string | null>>();

/** Réduit une image (ou une portion) dans un carré SIZE × SIZE, proportions gardées, fond transparent. */
function fit(src: CanvasImageSource, sw: number, sh: number): string | null {
  const c = document.createElement("canvas");
  c.width = SIZE;
  c.height = SIZE;
  const ctx = c.getContext("2d");
  if (!ctx || sw <= 0 || sh <= 0) return null;
  const k = SIZE / Math.max(sw, sh);
  const w = sw * k;
  const h = sh * k;
  ctx.drawImage(src, 0, 0, sw, sh, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
  return c.toDataURL("image/png");
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("image illisible"));
    i.src = url;
  });
}

function videoFrame(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    let done = false;
    const finish = (r: string | null) => {
      if (done) return;
      done = true;
      resolve(r);
      v.removeAttribute("src");
      v.load();
    };
    v.addEventListener("loadeddata", () => (v.currentTime = Math.min(0.5, (v.duration || 1) / 3)), { once: true });
    v.addEventListener("seeked", () => finish(fit(v, v.videoWidth, v.videoHeight)), { once: true });
    v.addEventListener("error", () => finish(null), { once: true });
    window.setTimeout(() => finish(null), 8000);
    v.src = url;
  });
}

// Un seul rendu WebGL pour toutes les vignettes de modèles, une à la fois.
let renderer: THREE.WebGLRenderer | null = null;
let queue: Promise<unknown> = Promise.resolve();

async function modelShot(ed: Editor, a: Asset): Promise<string | null> {
  const node: SceneNode = { id: -1, name: "", kind: { Model: { asset: a.id } }, pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1], color: [255, 255, 255], visible: true, cast_shadows: false, locked: false, media: defaultMedia() };
  const view = await NodeView.build(node, ed.get().project, ed.assetUrl);
  try {
    if (view.error) return null;
    renderer ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(SIZE * 2, SIZE * 2, false);
    renderer.setClearColor(0x000000, 0);
    const world = new THREE.Scene();
    addLights(world);
    world.add(view.group);
    const box = new THREE.Box3().setFromObject(view.group);
    const center = box.getCenter(new THREE.Vector3());
    const radius = box.getSize(new THREE.Vector3()).length() / 2 || 0.2;
    const cam = new THREE.PerspectiveCamera(35, 1, 0.001, 100);
    const dist = (radius / Math.sin((35 * Math.PI) / 360)) * 1.05;
    cam.position.copy(center).add(new THREE.Vector3(0.9, 0.7, 1.1).normalize().multiplyScalar(dist));
    cam.lookAt(center);
    renderer.render(world, cam);
    return fit(renderer.domElement, SIZE * 2, SIZE * 2);
  } finally {
    view.dispose();
  }
}

async function make(ed: Editor, a: Asset): Promise<string | null> {
  if (a.kind === "Audio" || a.kind === "Font") return null;
  if (a.kind === "Model") {
    const run = queue.then(() => modelShot(ed, a));
    queue = run.catch(() => null);
    return run;
  }
  const url = await ed.assetUrl(a.file);
  if (!url) return null;
  if (a.kind === "Video") return videoFrame(url);
  const img = await loadImage(url);
  // Animation : la première image est en haut à gauche de la planche.
  if (a.kind === "Sequence" && a.sheet) return fit(img, img.naturalWidth / a.sheet.cols, img.naturalHeight / a.sheet.rows);
  return fit(img, img.naturalWidth, img.naturalHeight);
}

const thumbKey = (ed: Editor, a: Asset): string => `${ed.store.key}|${a.kind}|${a.file}`;

export function assetThumb(ed: Editor, a: Asset): Promise<string | null> {
  const key = thumbKey(ed, a);
  let p = cache.get(key);
  if (!p) {
    p = make(ed, a).catch(() => null);
    cache.set(key, p);
  }
  return p;
}

export function useAssetThumb(ed: Editor, a: Asset | undefined): string | null {
  const key = a ? thumbKey(ed, a) : "";
  const [got, setGot] = useState<{ key: string; url: string | null }>({ key: "", url: null });
  useEffect(() => {
    if (!a) return;
    let alive = true;
    void assetThumb(ed, a).then((url) => {
      if (alive) setGot({ key, url });
    });
    return () => {
      alive = false;
    };
  }, [ed, a, key]);
  return got.key === key ? got.url : null;
}

/** Vignette d'un fichier, ou `children` (une icône) tant qu'elle n'est pas prête ou s'il n'y en a pas (son). */
export function Thumb({ ed, asset, children }: { ed: Editor; asset: Asset | undefined; children: ReactNode }) {
  const url = useAssetThumb(ed, asset);
  return (
    <span className="thumb" aria-hidden>
      {url ? <img src={url} alt="" draggable={false} /> : children}
    </span>
  );
}
