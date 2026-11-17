// Compilation d'une image repère pour le suivi d'image (MindAR) : l'image devient un fichier .mind
// (points caractéristiques), lu par la page publiée pour reconnaître l'affiche, la carte ou le flyer.

/** Au-delà, la compilation est longue sans gain de suivi. */
const MAX_SIDE = 1000;

export async function compileImageTarget(image: Blob, onProgress: (percent: number) => void): Promise<Blob> {
  const bmp = await createImageBitmap(image);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Dessin impossible dans ce navigateur.");
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const { Compiler } = await import("../vendor/mindar/mindar-image.prod.js");
  const compiler = new Compiler();
  await compiler.compileImageTargets([canvas], (p) => onProgress(Math.min(100, Math.max(0, p))));
  const data = compiler.exportData();
  return new Blob([new Uint8Array(data)], { type: "application/octet-stream" });
}
