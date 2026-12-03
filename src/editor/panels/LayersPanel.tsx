// Panneau « Calques » : objets de la scène (glisser pour changer l'ordre, double-clic pour renommer).
// Les fichiers (sons compris) sont dans la bibliothèque du panneau Contenu.

import { Box, Columns3, Eye, EyeOff, Film, Image, Images, Lock, LockOpen, Orbit, TreeDeciduous, TriangleAlert, Type } from "lucide-react";
import { useState, type ReactNode } from "react";
import { assetDetail } from "../../core/asset-label.ts";
import { findAsset, nodeAssetId, type NodeKind, type Project, type SceneNode } from "../../core/model.ts";
import { type Editor, useEditor } from "../state.ts";
import { Thumb } from "../thumbs.tsx";

/** Type de données d'un calque glissé (valeur : id de l'objet). */
const LAYER_DRAG = "application/x-ar-layer";

function kindIcon(k: NodeKind): ReactNode {
  if ("Text" in k) return <Type size={16} />;
  if ("Image" in k) return <Image size={16} />;
  if ("Video" in k) return <Film size={16} />;
  if ("Sequence" in k) return <Images size={16} />;
  if ("Wall" in k) return k.Wall.layout === "Orb" ? <Orbit size={16} /> : k.Wall.layout === "Tree" ? <TreeDeciduous size={16} /> : <Columns3 size={16} />;
  return <Box size={16} />;
}

/** Type et format sous le nom de l'objet, pour distinguer deux objets de même nom. */
function kindDetail(k: NodeKind, p: Project): string {
  if ("Shape" in k) return "forme";
  if ("Text" in k) return "texte";
  if ("Wall" in k) return `${k.Wall.layout === "Orb" ? "orbe" : k.Wall.layout === "Tree" ? "arbre de phrases" : "mur de phrases"}${k.Wall.source ? " · source en direct" : ""}`;
  const id = nodeAssetId(k);
  const a = id === null ? undefined : findAsset(p, id);
  return a ? assetDetail(a) : "fichier introuvable";
}

export function LayersPanel({ ed }: { ed: Editor }) {
  const st = useEditor(ed);
  const scene = ed.scene;
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [renaming, setRenaming] = useState<number | null>(null);
  const sounds = st.project.assets.filter((a) => a.kind === "Audio").length;

  const edit = (id: number, fn: (x: SceneNode) => void) =>
    ed.update((_p, s) => {
      const x = s.nodes.find((y) => y.id === id);
      if (x) fn(x);
    });
  // L'ordre des calques est celui de scene.nodes (le dernier est en haut de la liste).
  const move = (from: number, to: number) =>
    ed.update((_p, s) => {
      const i = s.nodes.findIndex((n) => n.id === from);
      const j = s.nodes.findIndex((n) => n.id === to);
      if (i < 0 || j < 0 || i === j) return;
      const [m] = s.nodes.splice(i, 1);
      if (m) s.nodes.splice(j, 0, m);
    });

  return (
    <div className="panel-scroll">
      {scene.nodes.length === 0 ? <p className="muted small">Aucun objet dans cette scène.</p> : null}
      <ul className="list">
        {[...scene.nodes].reverse().map((n) => {
          const error = ed.nodeInfo(n.id)?.error ?? null;
          const assetId = nodeAssetId(n.kind);
          const asset = assetId === null ? undefined : findAsset(st.project, assetId);
          const icon = error ? (
            <span className="thumb list__icon--error" aria-hidden>
              <TriangleAlert size={16} />
            </span>
          ) : (
            <Thumb ed={ed} asset={asset}>
              {kindIcon(n.kind)}
            </Thumb>
          );
          return (
            <li
              key={n.id}
              className={`list__row${st.selection === n.id ? " is-selected" : ""}${n.visible ? "" : " is-muted"}${over === n.id && dragging !== n.id ? " is-drop" : ""}`}
              draggable={renaming !== n.id}
              onDragStart={(e) => {
                e.dataTransfer.setData(LAYER_DRAG, String(n.id));
                e.dataTransfer.effectAllowed = "move";
                setDragging(n.id);
              }}
              onDragEnd={() => {
                setDragging(null);
                setOver(null);
              }}
              onDragOver={(e) => {
                if (dragging === null || !e.dataTransfer.types.includes(LAYER_DRAG)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setOver(n.id);
              }}
              onDrop={(e) => {
                if (dragging === null) return;
                e.preventDefault();
                e.stopPropagation();
                move(dragging, n.id);
                setDragging(null);
                setOver(null);
              }}
            >
              {renaming === n.id ? (
                <span className="list__main">
                  {icon}
                  <input
                    className="input"
                    aria-label="Nouveau nom de l'objet"
                    autoFocus
                    defaultValue={n.name}
                    maxLength={40}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      if (v && v !== n.name) edit(n.id, (x) => (x.name = v));
                      setRenaming(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") {
                        e.currentTarget.value = n.name;
                        e.currentTarget.blur();
                      }
                    }}
                  />
                </span>
              ) : (
                <button type="button" className="list__main" onClick={() => ed.select(n.id)} onDoubleClick={() => setRenaming(n.id)} title={error ? `Ne s'affiche pas : ${error}` : "Double-clic pour renommer"}>
                  {icon}
                  <span className="list__label">
                    {n.name}
                    <span className="list__meta">{error ? "ne s'affiche pas" : kindDetail(n.kind, st.project)}</span>
                  </span>
                </button>
              )}
              <button type="button" className="icon-btn" title={n.visible ? "Masquer au départ" : "Afficher au départ"} aria-label={n.visible ? "Masquer au départ" : "Afficher au départ"} onClick={() => edit(n.id, (x) => (x.visible = !x.visible))}>
                {n.visible ? <Eye size={16} /> : <EyeOff size={16} />}
              </button>
              <button type="button" className="icon-btn" title={n.locked ? "Déverrouiller" : "Verrouiller"} aria-label={n.locked ? "Déverrouiller" : "Verrouiller"} onClick={() => edit(n.id, (x) => (x.locked = !x.locked))}>
                {n.locked ? <Lock size={16} /> : <LockOpen size={16} />}
              </button>
            </li>
          );
        })}
      </ul>
      {scene.nodes.length > 1 ? <p className="muted small desktop-only">Glissez un calque pour changer l'ordre ; double-clic sur un nom pour le renommer.</p> : null}
      {sounds > 0 ? <p className="muted small">Les sons ({sounds}) sont dans Contenu › Fichiers du projet ; ils se jouent avec l'action « Lire le son » d'un comportement.</p> : null}
    </div>
  );
}
