// Avant un test, un export ou une publication : enregistre le projet et prépare le suivi des images repères pas
// encore compilées, en affichant l'avancement (le calcul tourne hors de la page, voir image-target.ts).

import type { Editor } from "./state.ts";

export async function prepareTargets(ed: Editor, onStep: (msg: string) => void): Promise<void> {
  await ed.saveNow();
  const pending = ed.pendingTargets();
  for (const [i, a] of pending.entries()) {
    const count = pending.length > 1 ? ` (${i + 1}/${pending.length})` : "";
    onStep(`Préparation du suivi de l'image « ${a.name} »${count} : 0 %`);
    await ed.prepareTarget(a.id, (pc) => onStep(`Préparation du suivi de l'image « ${a.name} »${count} : ${Math.round(pc)} %`));
  }
  await ed.saveNow();
}
