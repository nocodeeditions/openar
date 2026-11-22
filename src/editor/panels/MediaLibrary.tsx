// Bibliothèque : les fichiers du projet. Ajouter à la scène (bouton ou glisser dans la vue 3D), renommer, retirer.
// Un fichier retiré reste récupérable avec « Annuler » ; il n'est effacé du disque qu'à la fermeture du projet.

import { Box, Film, Image, Images, Pencil, Plus, Trash, Type, Volume2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { assetDetail, assetUses, describeUses, isUnused } from "../../core/asset-label.ts";
import type { Asset, AssetKind } from "../../core/model.ts";
import { Collapsible } from "../Collapsible.tsx";
import { type Editor, useEditor } from "../state.ts";
import { Thumb } from "../thumbs.tsx";
import { Confirm } from "../ui.tsx";

/** Type de données d'un fichier glissé de la bibliothèque vers la vue 3D (valeur : id du fichier). */
export const ASSET_DRAG = "application/x-ar-asset";

const ICON: Record<AssetKind, ReactNode> = {
  Model: <Box size={16} />,
  Image: <Image size={16} />,
  Audio: <Volume2 size={16} />,
  Video: <Film size={16} />,
  Sequence: <Images size={16} />,
  Font: <Type size={16} />,
};

const LATER = "Vous pourrez annuler tant que le projet est ouvert ; le fichier est effacé à la fermeture du projet.";

export function MediaLibrary({ ed }: { ed: Editor }) {
  const st = useEditor(ed);
  const [renaming, setRenaming] = useState<number | null>(null);
  const [toRemove, setToRemove] = useState<Asset | null>(null);
  const [askPurge, setAskPurge] = useState(false);
  const p = st.project;
  const rows = p.assets.map((a) => ({ a, uses: assetUses(p, a.id) }));
  const unused = rows.filter((r) => isUnused(r.uses));
  const removeUses = toRemove ? assetUses(p, toRemove.id) : null;

  return (
    <>
      <Collapsible id="library" title={`Fichiers du projet (${p.assets.length})`}>
        {p.assets.length === 0 ? (
          <p className="muted small">Les fichiers importés apparaissent ici. Vous pourrez les ajouter à plusieurs scènes sans les réimporter.</p>
        ) : (
          <p className="muted small desktop-only">Glissez un fichier dans la vue 3D pour le poser à cet endroit.</p>
        )}
        <ul className="list">
          {rows.map(({ a, uses }) => {
            // Sons et polices ne deviennent pas des objets (action « Lire le son », réglage d'un mur de phrases).
            const placeable = a.kind !== "Audio" && a.kind !== "Font";
            return (
              <li
                key={a.id}
                className="list__row"
                draggable={placeable && renaming !== a.id}
                onDragStart={(e) => {
                  e.dataTransfer.setData(ASSET_DRAG, String(a.id));
                  e.dataTransfer.effectAllowed = "copy";
                }}
              >
                <span className="list__main">
                  <Thumb ed={ed} asset={a}>
                    {ICON[a.kind]}
                  </Thumb>
                  {renaming === a.id ? (
                    <input
                      className="input"
                      aria-label="Nouveau nom du fichier"
                      autoFocus
                      defaultValue={a.name}
                      maxLength={40}
                      onBlur={(e) => {
                        const v = e.target.value.trim();
                        if (v && v !== a.name) ed.renameAsset(a.id, v);
                        setRenaming(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                        if (e.key === "Escape") {
                          e.currentTarget.value = a.name;
                          e.currentTarget.blur();
                        }
                      }}
                    />
                  ) : (
                    <span className="list__label" title={a.alt ? `${a.file} + ${a.alt}` : a.file}>
                      {a.name}
                      <span className="list__meta">
                        {assetDetail(a)} · {describeUses(uses)}
                      </span>
                    </span>
                  )}
                </span>
                {placeable ? (
                  <button type="button" className="icon-btn" aria-label={`Ajouter « ${a.name} » à la scène`} title="Ajouter à la scène" onClick={() => ed.addAssetToScene(a.id)}>
                    <Plus size={16} />
                  </button>
                ) : null}
                <button type="button" className="icon-btn" aria-label={`Renommer « ${a.name} »`} title="Renommer" onClick={() => setRenaming(a.id)}>
                  <Pencil size={16} />
                </button>
                <button type="button" className="icon-btn" aria-label={`Retirer « ${a.name} » du projet`} title="Retirer du projet" onClick={() => setToRemove(a)}>
                  <Trash size={16} />
                </button>
              </li>
            );
          })}
        </ul>
        {unused.length > 0 ? (
          <button type="button" className="btn btn--ghost btn--block" onClick={() => setAskPurge(true)}>
            <Trash size={16} /> Retirer {unused.length > 1 ? `les ${unused.length} fichiers inutilisés` : "le fichier inutilisé"}
          </button>
        ) : null}
      </Collapsible>
      <Confirm
        open={toRemove !== null}
        title={`Retirer « ${toRemove?.name ?? ""} » du projet ?`}
        message={
          removeUses && !isUnused(removeUses)
            ? `Il sert ici : ${describeUses(removeUses)}.${removeUses.objects ? " Les objets qui l'affichent seront supprimés avec leurs comportements." : ""} ${LATER}`
            : `Il ne sert nulle part. ${LATER}`
        }
        confirmLabel="Retirer"
        danger
        onCancel={() => setToRemove(null)}
        onConfirm={() => {
          if (toRemove) ed.removeAssets([toRemove.id]);
          setToRemove(null);
        }}
      />
      <Confirm
        open={askPurge}
        title="Retirer les fichiers inutilisés ?"
        message={`${unused.map((r) => r.a.name).join(", ")}. ${LATER}`}
        confirmLabel="Retirer"
        danger
        onCancel={() => setAskPurge(false)}
        onConfirm={() => {
          ed.removeAssets(unused.map((r) => r.a.id));
          setAskPurge(false);
        }}
      />
    </>
  );
}
