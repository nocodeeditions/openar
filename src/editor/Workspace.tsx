// Espace de travail : barre du haut, panneaux, vue 3D, comportements, raccourcis clavier, glisser-déposer.

import {
  ArrowLeft,
  CloudUpload,
  Focus,
  Keyboard,
  Layers,
  MousePointer2,
  Move,
  Pencil,
  Play,
  Plus,
  Redo2,
  Rotate3d,
  Scaling,
  Share2,
  Shapes,
  Smartphone,
  SlidersHorizontal,
  Trash,
  Undo2,
  Zap,
} from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { ANCHOR_LABEL, newId } from "../core/model.ts";
import { BehaviorsPanel } from "./panels/BehaviorsPanel.tsx";
import { ContentPanel } from "./panels/ContentPanel.tsx";
import { deleteNode, duplicateNode, InspectorPanel } from "./panels/InspectorPanel.tsx";
import { LayersPanel } from "./panels/LayersPanel.tsx";
import { ASSET_DRAG } from "./panels/MediaLibrary.tsx";
import { PublishDialog } from "./PublishDialog.tsx";
import { ScaleLegend } from "./ScaleLegend.tsx";
import { ShareDialog } from "./ShareDialog.tsx";
import { Splitter, usePanelSizes } from "./Splitter.tsx";
import { TestDialog } from "./TestDialog.tsx";
import { type Editor, type Tool, useEditor } from "./state.ts";
import { Confirm, Modal, Segmented } from "./ui.tsx";
import { Viewport } from "./viewport.ts";

type LeftTab = "content" | "layers";
type MobileTab = "content" | "layers" | "props" | "behaviors";

const TOOLS: { tool: Tool; label: string; key: string; icon: ReactNode }[] = [
  { tool: "select", label: "Sélectionner", key: "V", icon: <MousePointer2 size={18} /> },
  { tool: "move", label: "Déplacer", key: "E", icon: <Move size={18} /> },
  { tool: "rotate", label: "Faire pivoter", key: "R", icon: <Rotate3d size={18} /> },
  { tool: "scale", label: "Redimensionner", key: "S", icon: <Scaling size={18} /> },
];

const MAC = typeof navigator !== "undefined" && navigator.userAgent.includes("Mac");
const MOD = MAC ? "⌘" : "Ctrl+";
const SHORTCUTS: readonly (readonly [string, string])[] = [
  ["V", "Outil Sélectionner"],
  ["E", "Outil Déplacer"],
  ["R", "Outil Faire pivoter"],
  ["S", "Outil Redimensionner"],
  ["⇧ + poignée", "Redimensionner en gardant les proportions (toujours le cas si le cadenas de la taille est fermé)"],
  ["F", "Cadrer l'objet sélectionné"],
  ["⇧F", "Cadrer toute la scène"],
  ["P", "Passer de Modifier à Aperçu"],
  ["Échap", "Désélectionner"],
  ["Suppr", "Supprimer l'objet"],
  [`${MOD}Z`, "Annuler"],
  [MAC ? "⇧⌘Z" : "Ctrl+Y", "Rétablir"],
  [`${MOD}D`, "Dupliquer l'objet"],
  [`${MOD}.`, "Poser l'objet au sol"],
  [`${MOD}S`, "Enregistrer tout de suite"],
  [`${MOD}E`, "Exporter un dossier WebAR"],
  ["?", "Afficher cette aide"],
];

const SAVE_LABEL = { saved: "Enregistré", pending: "Modifié", saving: "Enregistrement…", error: "Échec de l'enregistrement" } as const;

/** `onClose` reçoit l'image de la vue 3D, gardée comme aperçu du projet sur l'accueil. */
export function Workspace({ ed, onClose }: { ed: Editor; onClose: (thumb: Blob | null) => void }) {
  const st = useEditor(ed);
  const host = useRef<HTMLDivElement>(null);
  const wsRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = usePanelSizes();
  const [vp, setVp] = useState<Viewport | null>(null);
  const [left, setLeft] = useState<LeftTab>("content");
  const [mobile, setMobile] = useState<MobileTab>("content");
  const [share, setShare] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [testing, setTesting] = useState(false);
  const [help, setHelp] = useState(false);
  const [notice, setNotice] = useState("");
  const [dropping, setDropping] = useState(false);
  const [askDeleteScene, setAskDeleteScene] = useState(false);
  const scene = ed.scene;
  const published = !!st.project.publish.server_id;

  // Tailles des panneaux : variables CSS lues par la grille (styles.css, .ws).
  useLayoutEffect(() => {
    const el = wsRef.current;
    if (!el) return;
    el.style.setProperty("--left-w", `${sizes.left}px`);
    el.style.setProperty("--right-w", `${sizes.right}px`);
    el.style.setProperty("--bottom-h", `${sizes.bottom}px`);
  }, [sizes]);

  // L'onglet de la scène active reste visible (nouvelle scène, changement de scène) ; la marge de défilement
  // (`scroll-padding-inline-end`, panels.css) l'empêche de passer sous « + Scène ».
  const sceneCount = st.project.scenes.length;
  useEffect(() => {
    tabsRef.current?.querySelector(".scene-tab.is-on")?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [st.sceneId, sceneCount]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 6000);
    return () => window.clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const v = new Viewport(el, ed, setNotice);
    setVp(v);
    return () => {
      v.dispose();
      setVp(null);
    };
  }, [ed]);

  // Prévenir avant de quitter avec des modifications non enregistrées.
  useEffect(() => {
    const onBefore = (e: BeforeUnloadEvent) => {
      if (ed.hasUnsaved) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBefore);
    return () => window.removeEventListener("beforeunload", onBefore);
  }, [ed]);

  const importFiles = async (files: File[]) => {
    try {
      const r = await ed.importFiles(files);
      const parts = [];
      if (r.added) parts.push(`${r.added} fichier(s) importé(s)`);
      if (r.refused.length) parts.push(`format non pris en charge : ${r.refused.join(", ")}`);
      parts.push(...r.warnings);
      setNotice(parts.join(" · "));
    } catch (e) {
      setNotice(`Import impossible : ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const snapshot = () => (vp ? vp.snapshot() : Promise.resolve(null));
  const close = () => void snapshot().then(onClose);

  /** Un fichier de la bibliothèque se dépose seulement dans la vue 3D. */
  const overViewport = (e: DragEvent) => e.target instanceof Node && host.current?.contains(e.target) === true;

  // Raccourcis clavier.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      const sel = ed.get().selection;
      if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) ed.redo();
        else ed.undo();
      } else if (mod && k === "y") {
        e.preventDefault();
        ed.redo();
      } else if (mod && k === "s") {
        e.preventDefault();
        void ed.saveNow();
      } else if (mod && k === "d") {
        e.preventDefault();
        if (sel !== null) duplicateNode(ed, sel);
      } else if (mod && k === "e") {
        e.preventDefault();
        setShare(true);
      } else if (mod && e.key === ".") {
        e.preventDefault();
        if (sel !== null) ed.update((_p, s) => void s.nodes.filter((n) => n.id === sel).forEach((n) => (n.pos = [n.pos[0], 0, n.pos[2]])));
      } else if (mod) {
        return;
      } else if (e.key === "?") setHelp(true);
      else if (k === "v") ed.setTool("select");
      else if (k === "e") ed.setTool("move");
      else if (k === "r") ed.setTool("rotate");
      else if (k === "s") ed.setTool("scale");
      else if (k === "f") {
        if (e.shiftKey) vp?.frameAll();
        else vp?.frameSelection();
      } else if (k === "escape") ed.select(null);
      else if ((k === "delete" || k === "backspace") && sel !== null && ed.get().mode === "edit") {
        e.preventDefault();
        deleteNode(ed, sel);
      } else if (k === "p") ed.setMode(ed.get().mode === "edit" ? "preview" : "edit");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ed, vp]);

  const addScene = () => {
    let id = 0;
    ed.update((p) => {
      id = newId(p);
      p.scenes.push({ id, name: `Scène ${p.scenes.length + 1}`, anchor: scene.anchor, anchor_image: scene.anchor_image, anchor_size: scene.anchor_size, geo: [...scene.geo], nodes: [], behaviors: [] });
    });
    ed.setScene(id);
  };

  const deleteScene = () => {
    const id = scene.id;
    ed.update((p) => {
      p.scenes = p.scenes.filter((s) => s.id !== id);
      for (const s of p.scenes) for (const b of s.behaviors) for (const a of b.actions) if (a.scene === id) a.scene = 0;
    });
  };

  const preview = st.mode === "preview";
  const mobileSheet = (t: MobileTab) => `mobile-${t === mobile ? "on" : "off"}`;

  return (
    <div
      ref={wsRef}
      className={`ws${preview ? " is-preview" : ""}${dropping ? " is-dropping" : ""}`}
      onDragOver={(e) => {
        const types = e.dataTransfer.types;
        if (types.includes(ASSET_DRAG)) {
          if (!overViewport(e)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          return;
        }
        if (!types.includes("Files")) return;
        e.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDropping(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDropping(false);
        const assetId = Number(e.dataTransfer.getData(ASSET_DRAG));
        if (assetId) {
          if (overViewport(e)) ed.addAssetToScene(assetId, vp?.groundPoint(e.clientX, e.clientY) ?? undefined);
          return;
        }
        const files = [...e.dataTransfer.files];
        if (files.length) void importFiles(files);
      }}
    >
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="Mes projets" title="Mes projets" onClick={close}>
          <ArrowLeft size={18} />
        </button>
        <span className="brand">AR</span>
        <span className="topbar__name" title={ed.store.label}>
          {st.project.name}
        </span>
        <Segmented
          value={st.mode}
          onChange={(m) => ed.setMode(m)}
          options={[
            { value: "edit", label: "Modifier", icon: <Pencil size={16} /> },
            { value: "preview", label: "Aperçu", icon: <Play size={16} /> },
          ]}
        />
        <span className="spacer" />
        <button type="button" className={`save save--${st.save}`} title={st.saveError || `Enregistrement automatique (${MOD}S pour forcer)`} onClick={() => void ed.saveNow()}>
          {SAVE_LABEL[st.save]}
        </button>
        <button type="button" className="icon-btn" aria-label="Annuler" title={`Annuler (${MOD}Z)`} disabled={!st.canUndo} onClick={ed.undo}>
          <Undo2 size={18} />
        </button>
        <button type="button" className="icon-btn" aria-label="Rétablir" title={`Rétablir (${MAC ? "⇧⌘Z" : "Ctrl+Y"})`} disabled={!st.canRedo} onClick={ed.redo}>
          <Redo2 size={18} />
        </button>
        <button type="button" className="icon-btn topbar__help" aria-label="Raccourcis clavier" title="Raccourcis clavier (?)" onClick={() => setHelp(true)}>
          <Keyboard size={18} />
        </button>
        <button type="button" className="btn btn--ghost topbar__test" onClick={() => setTesting(true)} title="Tester sur mon téléphone">
          <Smartphone size={16} /> <span>Tester</span>
        </button>
        <button type="button" className="btn btn--ghost topbar__share" onClick={() => setShare(true)} title={`Exporter un dossier WebAR à héberger soi-même (${MOD}E)`}>
          <Share2 size={16} /> <span>Exporter</span>
        </button>
        <button type="button" className={`btn btn--primary topbar__publish${published ? " is-published" : ""}`} onClick={() => setPublishing(true)} title={published ? "Publié sur le serveur : mettre à jour ou dépublier" : "Publier sur le serveur (page de scan)"}>
          <CloudUpload size={16} /> <span>{published ? "Publié" : "Publier"}</span>
        </button>
      </header>

      <aside className={`left ${mobile === "content" || mobile === "layers" ? "mobile-on" : "mobile-off"}`}>
        <div className="left__tabs">
          <Segmented
            value={left}
            onChange={(t) => {
              setLeft(t);
              setMobile(t);
            }}
            options={[
              { value: "content", label: "Contenu" },
              { value: "layers", label: "Calques" },
            ]}
          />
        </div>
        {left === "content" ? <ContentPanel ed={ed} onImport={(f) => void importFiles(f)} /> : <LayersPanel ed={ed} />}
        <Splitter edge="left" sizes={sizes} onChange={setSizes} />
      </aside>

      <main className="stage">
        <div className="scenebar">
          <div className="scenebar__tabs" ref={tabsRef}>
            {st.project.scenes.map((s) => (
              <button key={s.id} type="button" className={`scene-tab${s.id === scene.id ? " is-on" : ""}`} onClick={() => ed.setScene(s.id)}>
                {s.name}
              </button>
            ))}
            <button type="button" className="scene-tab scene-tab--add" onClick={addScene} disabled={preview}>
              <Plus size={14} /> Scène
            </button>
            {st.project.scenes.length > 1 && !preview ? (
              <button type="button" className="icon-btn" aria-label="Supprimer la scène" title="Supprimer cette scène" onClick={() => setAskDeleteScene(true)}>
                <Trash size={16} />
              </button>
            ) : null}
          </div>
          <span className="scenebar__anchor">Ancrage : {ANCHOR_LABEL[scene.anchor]}</span>
        </div>
        <div className="viewport" ref={host}>
          {!preview ? (
            <div className="tools" role="toolbar" aria-label="Outils">
              {TOOLS.map((t) => (
                <button key={t.tool} type="button" className={`tool${st.tool === t.tool ? " is-on" : ""}`} title={`${t.label} (${t.key})`} aria-label={t.label} onClick={() => ed.setTool(t.tool)}>
                  {t.icon}
                </button>
              ))}
              <button type="button" className="tool" title="Cadrer (F, ⇧F pour tout)" aria-label="Cadrer" onClick={() => (st.selection === null ? vp?.frameAll() : vp?.frameSelection())}>
                <Focus size={18} />
              </button>
            </div>
          ) : null}
          <p className="viewport__hint">{preview ? "Aperçu : touchez les objets ; approchez la caméra pour la proximité. Le son et les liens fonctionnent." : st.selection === null ? "Cliquez un objet pour le sélectionner. Raccourcis clavier : touche ?" : "Glissez les poignées pour déplacer, faire pivoter ou redimensionner."}</p>
          <ScaleLegend />
          {dropping ? <div className="dropzone">Déposez vos fichiers pour les importer</div> : null}
          {notice ? (
            <div className="notice" role="status">
              {notice}
            </div>
          ) : null}
        </div>
      </main>

      <aside className={`right ${mobileSheet("props")}`}>
        <InspectorPanel ed={ed} />
        <Splitter edge="right" sizes={sizes} onChange={setSizes} />
      </aside>

      <section className={`bottom ${mobileSheet("behaviors")}`}>
        <BehaviorsPanel ed={ed} />
        <Splitter edge="bottom" sizes={sizes} onChange={setSizes} />
      </section>

      <nav className="mobile-tabs" aria-label="Panneaux">
        {(
          [
            { t: "content", label: "Ajouter", icon: <Shapes size={20} /> },
            { t: "layers", label: "Calques", icon: <Layers size={20} /> },
            { t: "props", label: "Propriétés", icon: <SlidersHorizontal size={20} /> },
            { t: "behaviors", label: "Comportements", icon: <Zap size={20} /> },
          ] as const
        ).map((x) => (
          <button
            key={x.t}
            type="button"
            className={mobile === x.t ? "is-on" : ""}
            onClick={() => {
              setMobile(x.t);
              if (x.t === "content" || x.t === "layers") setLeft(x.t);
            }}
          >
            {x.icon}
            <span>{x.label}</span>
          </button>
        ))}
      </nav>

      <ShareDialog ed={ed} open={share} onClose={() => setShare(false)} />
      <PublishDialog ed={ed} open={publishing} onClose={() => setPublishing(false)} snapshot={snapshot} />
      <TestDialog ed={ed} open={testing} onClose={() => setTesting(false)} />
      <Modal open={help} onClose={() => setHelp(false)} title="Raccourcis clavier">
        <dl className="keys">
          {SHORTCUTS.map(([key, label]) => (
            <Fragment key={key}>
              <dt>
                <kbd>{key}</kbd>
              </dt>
              <dd>{label}</dd>
            </Fragment>
          ))}
        </dl>
        <p className="muted small">Les raccourcis à une lettre ne marchent pas pendant la saisie dans un champ.</p>
        <div className="modal__actions">
          <button type="button" className="btn btn--primary" onClick={() => setHelp(false)}>
            Fermer
          </button>
        </div>
      </Modal>
      <Confirm
        open={askDeleteScene}
        title={`Supprimer « ${scene.name} » ?`}
        message={`Ses ${scene.nodes.length} objet(s) et ${scene.behaviors.length} comportement(s) seront supprimés. Vous pourrez annuler.`}
        confirmLabel="Supprimer la scène"
        danger
        onCancel={() => setAskDeleteScene(false)}
        onConfirm={() => {
          setAskDeleteScene(false);
          deleteScene();
        }}
      />
    </div>
  );
}
