// Plugin intégré Punchlines (contenu) : une section « Punchlines » du panneau Contenu, dont les tuiles ajoutent des
// sculptures de phrases importées en direct depuis Punchlines. Les phrases ne se saisissent pas dans l'éditeur.
// Les photos du projet peuvent aller sur la carte de Punchlines (pseudo, position), carrées comme sur la page AR :
// proposé d'office à l'ajout des premières tours, et réglable ici.
// Chargé par le cœur seulement s'il est activé (src/sdk/plugins.ts) ; activé d'office avec le template Sonar.

import { Columns3 } from "lucide-react";
import { Collapsible, type ContentSectionProps, definePlugin, freeSpot, makeNode, Toggle, useEditor } from "../../src/sdk/index.ts";
import { postsToPunchlines, punchlinesTowers, setPunchlinesPhotos } from "./punchlines.ts";

function PunchlinesSection({ ed }: ContentSectionProps) {
  const st = useEditor(ed);
  const addTowers = () => {
    let id = 0;
    ed.update((p, scene) => {
      // Premières tours d'un projet sans réglage de photos : photos comme sur la page AR de Punchlines.
      if (!p.photos) setPunchlinesPhotos(p, true);
      const n = makeNode(p, { Wall: punchlinesTowers() }, "Tours de punchlines", freeSpot(scene), [255, 255, 255]);
      scene.nodes.push(n);
      id = n.id;
    });
    ed.select(id);
  };
  return (
    <Collapsible id="punchlines" title="Punchlines">
      <div className="tiles">
        <button type="button" className="tile" onClick={addTowers} title="Les punchlines du site, en bandes qui défilent sur 4 tours, mises à jour en direct">
          <span className="tile__icon">
            <Columns3 />
          </span>
          <span>Tours</span>
        </button>
      </div>
      <Toggle label="Photos sur la carte de Punchlines" checked={postsToPunchlines(st.project)} onChange={(v) => ed.update((p) => setPunchlinesPhotos(p, v))} />
      <p className="muted small">Après une photo, le visiteur peut la publier sur Punchlines avec son pseudo et sa position : elle apparaît sur la carte, dans Sillages et Escales. Les photos sont carrées.</p>
    </Collapsible>
  );
}

export default definePlugin({ ContentSection: PunchlinesSection });
