// Plugin intégré Punchlines (contenu) : une section « Punchlines » du panneau Contenu, dont les tuiles ajoutent des
// sculptures de phrases importées en direct depuis Punchlines. Les phrases ne se saisissent pas dans l'éditeur.
// Chargé par le cœur seulement s'il est activé (src/sdk/plugins.ts) ; activé d'office avec le template Sonar.

import { Columns3 } from "lucide-react";
import { Collapsible, type ContentSectionProps, definePlugin, freeSpot, makeNode } from "../../src/sdk/index.ts";
import { punchlinesTowers } from "./punchlines.ts";

function PunchlinesSection({ ed }: ContentSectionProps) {
  const addTowers = () => {
    let id = 0;
    ed.update((p, scene) => {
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
    </Collapsible>
  );
}

export default definePlugin({ ContentSection: PunchlinesSection });
