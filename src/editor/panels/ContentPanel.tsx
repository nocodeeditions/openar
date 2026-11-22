// Panneau « Contenu » : import de fichiers, formes de départ (dont le texte) et bibliothèque des fichiers du projet.
// Le mur de phrases (0.21) est en attente (demande de Rudy, 0.24) : sa tuile est masquée (WALL_TILE), tout le reste
// est gardé ; un projet qui en contient un l'affiche toujours.

import { Box, Circle, Columns3, Cone, Cylinder, Disc, Info, Pyramid, Torus, Type, Upload } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { defaultWall, makeNode, SHAPE_COLOR, SHAPE_LABEL, SHAPES, type Shape } from "../../core/model.ts";
import { HelpLink } from "../../help/HelpDialog.tsx";
import { Collapsible } from "../Collapsible.tsx";
import { usePref } from "../prefs.ts";
import { type Editor, freeSpot, IMPORT_ACCEPT } from "../state.ts";
import { MediaLibrary } from "./MediaLibrary.tsx";

/** Tuile « Phrases » (mur de phrases) : masquée pour l'instant, à remettre à true pour la rendre. */
const WALL_TILE = false;

const SHAPE_ICON: Record<Shape, ReactNode> = {
  Cube: <Box />,
  Sphere: <Circle />,
  Cylinder: <Cylinder />,
  Cone: <Cone />,
  Torus: <Torus />,
  Pyramid: <Pyramid />,
  Disc: <Disc />,
};

export function ContentPanel({ ed, onImport }: { ed: Editor; onImport: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [info, setInfo] = usePref("import-info", false);
  const addShape = (shape: Shape) => {
    let id = 0;
    ed.update((p, scene) => {
      const n = makeNode(p, { Shape: shape }, SHAPE_LABEL[shape], freeSpot(scene), SHAPE_COLOR[shape]);
      scene.nodes.push(n);
      id = n.id;
    });
    ed.select(id);
  };
  const addText = () => {
    let id = 0;
    ed.update((p, scene) => {
      const spot = freeSpot(scene);
      const n = makeNode(p, { Text: { text: "Bonjour !" } }, "Texte", [spot[0], 0.35, spot[2]], [255, 255, 255]);
      scene.nodes.push(n);
      id = n.id;
    });
    ed.select(id);
  };
  const addWall = () => {
    let id = 0;
    ed.update((p, scene) => {
      const n = makeNode(p, { Wall: defaultWall() }, "Mur de phrases", freeSpot(scene), [255, 255, 255]);
      scene.nodes.push(n);
      id = n.id;
    });
    ed.select(id);
  };
  return (
    <div className="panel-scroll">
      <div className="import-row">
        <button type="button" className="btn btn--primary btn--block" aria-label="Importer des fichiers" title="Importer des fichiers" onClick={() => input.current?.click()}>
          <Upload size={18} /> <span className="btn__label">Importer des fichiers…</span>
        </button>
        <button type="button" className="icon-btn" aria-pressed={info} aria-label="Formats acceptés" title={info ? "Masquer les formats acceptés" : "Formats acceptés"} onClick={() => setInfo(!info)}>
          <Info size={18} />
        </button>
        <HelpLink page="contenu" />
      </div>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={IMPORT_ACCEPT}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) onImport(files);
        }}
      />
      {info ? (
        <div className="import-info">
          <p className="muted small">Modèles .glb ou .gltf, images .png/.jpg, GIF et WebP animés, vidéos .webm/.mp4/.mov, sons .mp3/.wav/.m4a/.ogg/.aac, ou glissez-les dans la fenêtre. Les fichiers sont copiés dans le projet.</p>
          <p className="muted small">Un .gltf qui a un .bin et des textures à côté : sélectionnez-les tous ensemble.</p>
          <p className="muted small">Vidéo à fond transparent : importez ensemble la version WebM (Android, ordinateur) et la version .mov HEVC (iPhone) sous le même nom.</p>
        </div>
      ) : null}
      <Collapsible id="shapes" title="Formes de départ">
        <div className="tiles">
          {SHAPES.map((s) => (
            <button key={s} type="button" className="tile" onClick={() => addShape(s)}>
              <span className="tile__icon" style={{ color: `rgb(${SHAPE_COLOR[s].join(",")})` }}>
                {SHAPE_ICON[s]}
              </span>
              <span>{SHAPE_LABEL[s]}</span>
            </button>
          ))}
          <button type="button" className="tile" onClick={addText}>
            <span className="tile__icon">
              <Type />
            </span>
            <span>Texte</span>
          </button>
          {WALL_TILE ? (
            <button type="button" className="tile" onClick={addWall} title="Phrases en bandes qui défilent, disposées en tours ; saisies ou lues en direct dans une source de données">
              <span className="tile__icon">
                <Columns3 />
              </span>
              <span>Phrases</span>
            </button>
          ) : null}
        </div>
      </Collapsible>
      <MediaLibrary ed={ed} />
    </div>
  );
}
