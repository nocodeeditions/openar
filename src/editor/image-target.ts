// Compilation d'une image repère pour le suivi d'image (MindAR) : l'image devient un fichier .mind
// (points caractéristiques), lu par la page publiée pour reconnaître l'affiche, la carte ou le flyer.
// Le calcul tourne dans un worker (la page reste fluide et le pourcentage avance) ; si le navigateur ne le permet pas
// (OffscreenCanvas absent, worker refusé), il tourne dans la page comme avant.

/** Au-delà, la compilation est longue sans gain de suivi. */
const MAX_SIDE = 1000;

function drawScaled(bmp: ImageBitmap): HTMLCanvasElement {
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Dessin impossible dans ce navigateur.");
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const clamp = (p: number): number => Math.min(100, Math.max(0, p));

function compileInWorker(canvas: HTMLCanvasElement, onProgress: (percent: number) => void): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./target-worker.ts", import.meta.url), { type: "module" });
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)));
      return;
    }
    const stop = (fn: () => void) => {
      worker.terminate();
      fn();
    };
    worker.addEventListener("message", (e: MessageEvent) => {
      const msg: unknown = e.data;
      if (typeof msg !== "object" || msg === null) return;
      const progress: unknown = Reflect.get(msg, "progress");
      const data: unknown = Reflect.get(msg, "data");
      const error: unknown = Reflect.get(msg, "error");
      if (typeof progress === "number") onProgress(clamp(progress));
      else if (data instanceof Uint8Array) stop(() => resolve(data));
      else if (typeof error === "string") stop(() => reject(new Error(error)));
    });
    worker.addEventListener("error", (e) => stop(() => reject(new Error(e.message || "worker indisponible"))));
    createImageBitmap(canvas)
      .then((bmp) => worker.postMessage(bmp, [bmp]))
      .catch((e: unknown) => stop(() => reject(e instanceof Error ? e : new Error(String(e)))));
  });
}

async function compileInPage(canvas: HTMLCanvasElement, onProgress: (percent: number) => void): Promise<Uint8Array> {
  const { Compiler } = await import("../vendor/mindar/mindar-image.prod.js");
  const compiler = new Compiler();
  await compiler.compileImageTargets([canvas], (p) => onProgress(clamp(p)));
  return compiler.exportData();
}

export async function compileImageTarget(image: Blob, onProgress: (percent: number) => void): Promise<Blob> {
  const bmp = await createImageBitmap(image);
  const canvas = drawScaled(bmp);
  bmp.close();
  onProgress(0);
  let data: Uint8Array;
  try {
    if (typeof OffscreenCanvas === "undefined") throw new Error("OffscreenCanvas absent");
    data = await compileInWorker(canvas, onProgress);
  } catch (e) {
    console.warn("suivi d'image : calcul dans la page", e);
    data = await compileInPage(canvas, onProgress);
  }
  return new Blob([new Uint8Array(data)], { type: "application/octet-stream" });
}
