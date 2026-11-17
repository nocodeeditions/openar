// Panneau « Calques » : objets de la scène, fichiers du projet.

import { Box, Eye, EyeOff, Film, Image, Images, Lock, LockOpen, TriangleAlert, Type, Volume2 } from "lucide-react";
import { type ReactNode } from "react";
import { assetDetail, assetLabel } from "../../core/asset-label.ts";
import { findAsset, nodeAssetId, type NodeKind, type Project } from "../../core/model.ts";
import { type Editor, useEditor } from "../state.ts";

function kindIcon(k: NodeKind): ReactNode {
  if ("Text" in k) return <Type size={16} />;
  if ("Image" in k) return <Image size={16} />;
  if ("Video" in k) return <Film size={16} />;
  if ("Sequence" in k) return <Images size={16} />;
  return <Box size={16} />;
}

/** Type et format sous le nom de l'objet, pour distinguer deux objets de même nom. */
function kindDetail(k: NodeKind, p: Project): string {
  if ("Shape" in k) return "forme";
  if ("Text" in k) return "texte";
  const id = nodeAssetId(k);
  const a = id === null ? undefined : findAsset(p, id);
  return a ? assetDetail(a) : "fichier introuvable";
}

export function LayersPanel({ ed }: { ed: Editor }) {
  const st = useEditor(ed);
  const scene = ed.scene;
  const sounds = st.project.assets.filter((a) => a.kind === "Audio");
  return (
    <div className="panel-scroll">
      {scene.nodes.length === 0 ? <p className="muted small">Aucun objet dans cette scène.</p> : null}
      <ul className="list">
        {[...scene.nodes].reverse().map((n) => {
          const error = ed.nodeInfo(n.id)?.error ?? null;
          return (
            <li key={n.id} className={`list__row${st.selection === n.id ? " is-selected" : ""}${n.visible ? "" : " is-muted"}`}>
              <button type="button" className="list__main" onClick={() => ed.select(n.id)} title={error ? `Ne s'affiche pas : ${error}` : undefined}>
                <span className={`list__icon${error ? " list__icon--error" : ""}`}>{error ? <TriangleAlert size={16} /> : kindIcon(n.kind)}</span>
                <span className="list__label">
                  {n.name}
                  <span className="list__meta">{error ? "ne s'affiche pas" : kindDetail(n.kind, st.project)}</span>
                </span>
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
          );
        })}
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
                  <span className="list__label">{assetLabel(a)}</span>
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
