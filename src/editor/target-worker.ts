// Compilation d'une image repère hors de la page (worker) : MindAR calcule plusieurs dizaines de secondes sans
// rendre la main ; dans la page, l'écran restait figé et le pourcentage ne bougeait pas.
// Reçoit une ImageBitmap, renvoie { progress } au fil du calcul puis { data } (le fichier .mind) ou { error }.

import "./worker-window.ts";
import { Compiler } from "../vendor/mindar/mindar-image.prod.js";

addEventListener("message", (e: MessageEvent) => {
  const image: unknown = e.data;
  if (!(image instanceof ImageBitmap)) return;
  void (async () => {
    try {
      const compiler = new Compiler();
      // MindAR lit les pixels avec un <canvas> ; dans un worker, un OffscreenCanvas fait le même travail.
      compiler.createProcessCanvas = (img) => new OffscreenCanvas(img.width, img.height);
      await compiler.compileImageTargets([image], (p) => postMessage({ progress: p }));
      const data = compiler.exportData();
      postMessage({ data }, { transfer: [data.buffer] });
    } catch (err) {
      postMessage({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      image.close();
    }
  })();
});
