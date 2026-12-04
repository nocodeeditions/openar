import type * as THREE from "three";

/**
 * Libère une texture : sa copie dans la carte graphique et, si elle vient d'un canevas, la mémoire de ce canevas tout de
 * suite. Sur iPhone, un canevas abandonné garde sa mémoire jusqu'au passage du ramasse-miettes : après quelques
 * changements de scène (sculptures de centaines de phrases), la photo manquait de mémoire et la page plantait.
 */
export function releaseTexture(t: THREE.Texture | null | undefined): void {
  if (!t) return;
  t.dispose();
  const img: unknown = t.image;
  if (typeof HTMLCanvasElement !== "undefined" && img instanceof HTMLCanvasElement) {
    img.width = 0;
    img.height = 0;
  }
}
