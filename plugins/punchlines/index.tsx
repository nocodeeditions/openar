// Plugin intégré Punchlines (contenu) : une section « Punchlines » du panneau Contenu, dont les tuiles ajoutent des
// sculptures de phrases importées en direct depuis Punchlines (tours, tapis). Les phrases ne se saisissent pas dans l'éditeur.
// Les photos du projet peuvent aller sur la carte de Punchlines (pseudo, position), carrées comme sur la page AR :
// proposé d'office à l'ajout des premières tours, et réglable ici.
// Chargé par le cœur seulement s'il est activé (src/sdk/plugins.ts) ; activé d'office avec le template Sonar.

import { BrickWall, Columns3 } from "lucide-react";
import { Collapsible, type ContentSectionProps, definePlugin, freeSpot, makeNode, Toggle, useEditor } from "../../src/sdk/index.ts";
import { backToPunchlines, postsToPunchlines, punchlinesRug, punchlinesTowers, setPunchlinesPhotos, setPunchlinesViewer } from "./punchlines.ts";

function PunchlinesSection({ ed }: ContentSectionProps) {
  const st = useEditor(ed);
  const add = (rug: boolean) => {
    let id = 0;
    ed.update((p, scene) => {
      // Première sculpture d'un projet sans réglage de photos : photos comme sur la page AR de Punchlines.
      if (!p.photos) setPunchlinesPhotos(p, true);
      const n = rug
        ? makeNode(p, { Wall: punchlinesRug() }, "Tapis de punchlines", [0, 0, 0], [255, 255, 255])
        : makeNode(p, { Wall: punchlinesTowers() }, "Tours de punchlines", freeSpot(scene), [255, 255, 255]);
      scene.nodes.push(n);
      id = n.id;
    });
    ed.select(id);
  };
  return (
    <Collapsible id="punchlines" title="Punchlines">
      <div className="tiles">
        <button type="button" className="tile" onClick={() => add(false)} title="Les punchlines du site, en bandes qui défilent sur 4 tours, mises à jour en direct">
          <span className="tile__icon">
            <Columns3 />
          </span>
          <span>Tours</span>
        </button>
        <button type="button" className="tile" onClick={() => add(true)} title="Toutes les punchlines du site en briques posées au sol, mises à jour en direct">
          <span className="tile__icon">
            <BrickWall />
          </span>
          <span>Tapis</span>
        </button>
      </div>
      <Toggle label="Photos sur la carte de Punchlines" checked={postsToPunchlines(st.project)} onChange={(v) => ed.update((p) => setPunchlinesPhotos(p, v))} />
      <p className="muted small">Après une photo, le visiteur peut la publier sur Punchlines avec son pseudo et sa position : elle apparaît sur la carte, dans Sillages et Escales. Les photos sont carrées.</p>
      <Toggle label="Retour à Punchlines et menu des sculptures" checked={backToPunchlines(st.project)} onChange={(v) => ed.update((p) => setPunchlinesViewer(p, v))} />
      <p className="muted small">Un bouton « ‹ Punchlines » ramène à la page AR du site ; un menu passe d'une sculpture à l'autre (une scène par sculpture, nommée Tours, Tapis…) sans quitter la réalité augmentée.</p>
    </Collapsible>
  );
}

export default definePlugin({ ContentSection: PunchlinesSection });
