// Plugin intégré Punchlines (contenu) : une section « Punchlines » du panneau Contenu, dont les tuiles ajoutent des
// sculptures de phrases importées en direct depuis Punchlines (tours, tapis, tropiques, cube, orbe, arbre). Les phrases ne se saisissent pas dans l'éditeur.
// Les photos du projet peuvent aller sur la carte de Punchlines (pseudo, position), carrées comme sur la page AR :
// proposé d'office à l'ajout des premières tours, et réglable ici.
// Chargé par le cœur seulement s'il est activé (src/sdk/plugins.ts) ; activé d'office avec le template Sonar.

import { Box, BrickWall, Columns3, Globe, Orbit, TreeDeciduous } from "lucide-react";
import { Collapsible, type ContentSectionProps, definePlugin, freeSpot, makeNode, Toggle, useEditor } from "../../src/sdk/index.ts";
import { backToPunchlines, postsToPunchlines, punchlinesCube, punchlinesGlobe, punchlinesOrb, punchlinesRug, punchlinesTowers, punchlinesTree, setPunchlinesPhotos, setPunchlinesViewer } from "./punchlines.ts";

function PunchlinesSection({ ed }: ContentSectionProps) {
  const st = useEditor(ed);
  const add = (kind: "towers" | "rug" | "globe" | "cube" | "orb" | "tree") => {
    let id = 0;
    ed.update((p, scene) => {
      // Première sculpture d'un projet sans réglage de photos : photos comme sur la page AR de Punchlines.
      if (!p.photos) setPunchlinesPhotos(p, true);
      const n =
        kind === "rug"
          ? makeNode(p, { Wall: punchlinesRug() }, "Tapis de punchlines", [0, 0, 0], [255, 255, 255])
          : kind === "globe"
            ? makeNode(p, { Wall: punchlinesGlobe() }, "Tropiques de punchlines", [0, 0, 0], [255, 255, 255])
            : kind === "cube"
              ? makeNode(p, { Wall: punchlinesCube() }, "Cube de punchlines", [0, 0, 0], [255, 255, 255])
              : kind === "orb"
                ? makeNode(p, { Wall: punchlinesOrb() }, "Orbe des écritures", [0, 0, 0], [255, 255, 255])
                : kind === "tree"
                  ? makeNode(p, { Wall: punchlinesTree() }, "Arbre de punchlines", [0, 0, 0], [255, 255, 255])
                  : makeNode(p, { Wall: punchlinesTowers() }, "Tours de punchlines", freeSpot(scene), [255, 255, 255]);
      scene.nodes.push(n);
      id = n.id;
    });
    ed.select(id);
  };
  return (
    <Collapsible id="punchlines" title="Punchlines">
      <div className="tiles">
        <button type="button" className="tile" onClick={() => add("towers")} title="Les punchlines du site, en bandes qui défilent sur 4 tours, mises à jour en direct">
          <span className="tile__icon">
            <Columns3 />
          </span>
          <span>Tours</span>
        </button>
        <button type="button" className="tile" onClick={() => add("rug")} title="Toutes les punchlines du site en briques posées au sol, mises à jour en direct">
          <span className="tile__icon">
            <BrickWall />
          </span>
          <span>Tapis</span>
        </button>
        <button type="button" className="tile" onClick={() => add("globe")} title="Toutes les punchlines du site en briques autour d'une sphère invisible, entre les tropiques, mises à jour en direct">
          <span className="tile__icon">
            <Globe />
          </span>
          <span>Tropiques</span>
        </button>
        <button type="button" className="tile" onClick={() => add("cube")} title="Les 4 tours arrêtées à 3 m, un cube : une sélection de punchlines qui change toutes les 20 secondes, mise à jour en direct">
          <span className="tile__icon">
            <Box />
          </span>
          <span>Cube</span>
        </button>
        <button type="button" className="tile" onClick={() => add("orb")} title="L'orbe chromatique de la page Sillages : une sphère de particules, un territoire coloré par écriture qui grandit avec ses punchlines, mis à jour en direct">
          <span className="tile__icon">
            <Orbit />
          </span>
          <span>Orbe</span>
        </button>
        <button type="button" className="tile" onClick={() => add("tree")} title="Un arbre fantôme où chaque punchline du site pend en bande qui se déroule ; une forme au hasard à chaque ouverture, mis à jour en direct">
          <span className="tile__icon">
            <TreeDeciduous />
          </span>
          <span>Arbre</span>
        </button>
      </div>
      <Toggle label="Photos sur la carte de Punchlines" checked={postsToPunchlines(st.project)} onChange={(v) => ed.update((p) => setPunchlinesPhotos(p, v))} />
      <p className="muted small">Après une photo, le visiteur peut la publier sur Punchlines avec son pseudo et sa position : elle apparaît sur la carte, dans Sillages et Escales. Les photos sont carrées.</p>
      <Toggle label="Retour à Punchlines et menu des sculptures" checked={backToPunchlines(st.project)} onChange={(v) => ed.update((p) => setPunchlinesViewer(p, v))} />
      <p className="muted small">Un bouton « ‹ Punchlines » ramène à la page AR du site ; un menu passe d'une sculpture à l'autre (une scène par sculpture, nommée Tours, Tapis, Tropiques, Cube, Orbe, Arbre…) sans quitter la réalité augmentée.</p>
    </Collapsible>
  );
}

export default definePlugin({ ContentSection: PunchlinesSection });
