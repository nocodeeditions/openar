// Panneau « Calques » : objets de la scène, fichiers du projet.

import { Box, Eye, EyeOff, Film, Image, Images, Lock, LockOpen, Type, Volume2 } from "lucide-react";
import { type ReactNode } from "react";
import type { NodeKind } from "../../core/model.ts";
import { type Editor, useEditor } from "../state.ts";

function kindIcon(k: NodeKind): ReactNode {
  if ("Text" in k) return <Type size={16} />;
  if ("Image" in k) return <Image size={16} />;
  if ("Video" in k) return <Film size={16} />;
  if ("Sequence" in k) return <Images size={16} />;
  return <Box size={16} />;
}

export function LayersPanel({ ed }: { ed: Editor }) {
  const st = useEditor(ed);
  const scene = ed.scene;
  const sounds = st.project.assets.filter((a) => a.kind === "Audio");
  return (
    <div className="panel-scroll">
      {scene.nodes.length === 0 ? <p className="muted small">Aucun objet dans cette scène.</p> : null}
      <ul className="list">
        {[...scene.nodes].reverse().map((n) => (
          <li key={n.id} className={`list__row${st.selection === n.id ? " is-selected" : ""}${n.visible ? "" : " is-muted"}`}>
            <button type="button" className="list__main" onClick={() => ed.select(n.id)}>
              <span className="list__icon">{kindIcon(n.kind)}</span>
              <span className="list__label">{n.name}</span>
            </button>
            <button
              type="button"
              className="icon-btn"
              title={n.visible ? "Masquer au départ" : "Afficher au départ"}
              aria-label={n.visible ? "Masquer au départ" : "Afficher au départ"}
              onClick={() =>
                ed.update((_p, s) => {
                  const x = s.nodes.find((y) => y.id === n.id);
                  if (x) x.visible = !x.visible;
                })
              }
            >
              {n.visible ? <Eye size={16} /> : <EyeOff size={16} />}
            </button>
            <button
              type="button"
              className="icon-btn"
              title={n.locked ? "Déverrouiller" : "Verrouiller"}
              aria-label={n.locked ? "Déverrouiller" : "Verrouiller"}
              onClick={() =>
                ed.update((_p, s) => {
                  const x = s.nodes.find((y) => y.id === n.id);
                  if (x) x.locked = !x.locked;
                })
              }
            >
              {n.locked ? <Lock size={16} /> : <LockOpen size={16} />}
            </button>
          </li>
        ))}
      </ul>
      {sounds.length > 0 ? (
        <>
          <h3 className="section-title">Sons du projet</h3>
          <ul className="list">
            {sounds.map((a) => (
              <li key={a.id} className="list__row">
                <span className="list__main">
                  <span className="list__icon">
                    <Volume2 size={16} />
                  </span>
                  <span className="list__label">{a.name}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="muted small">Un son se joue avec l'action « Lire le son » d'un comportement.</p>
        </>
      ) : null}
    </div>
  );
}
