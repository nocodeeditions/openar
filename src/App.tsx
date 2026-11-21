// Racine : accueil (projets) ou espace de travail, aide intégrée, et mise à jour de l'appli hors ligne (service worker).

import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import type { Project } from "./core/model.ts";
import { Editor } from "./editor/state.ts";
import { Home } from "./editor/Home.tsx";
import { Workspace } from "./editor/Workspace.tsx";
import { HelpHost } from "./help/HelpDialog.tsx";
import type { ProjectStore } from "./storage/store.ts";

export function App() {
  const [ed, setEd] = useState<Editor | null>(null);
  // « Plus tard » : le bandeau ne revient qu'au prochain chargement de la page.
  const [updateLater, setUpdateLater] = useState(false);
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    if (!offlineReady) return;
    const t = window.setTimeout(() => setOfflineReady(false), 6000);
    return () => window.clearTimeout(t);
  }, [offlineReady, setOfflineReady]);

  const open = (store: ProjectStore, project: Project) => setEd(new Editor(store, project));
  /** `thumb` : image de la vue 3D, gardée comme aperçu du projet sur l'accueil. */
  const close = async (thumb: Blob | null) => {
    if (!ed) return;
    await ed.saveNow();
    if (thumb) await ed.store.writeThumb(thumb).catch(() => undefined);
    // Les fichiers retirés de la bibliothèque ne sont effacés qu'ici, une fois le projet enregistré sans eux.
    if (!ed.hasUnsaved) await ed.purgeFiles().catch(() => 0);
    ed.dispose();
    setEd(null);
  };

  return (
    <>
      <HelpHost />
      {ed ? <Workspace key={ed.store.key} ed={ed} onClose={(thumb) => void close(thumb)} /> : <Home onOpen={open} />}
      {needRefresh && !updateLater ? (
        <div className="banner" role="status">
          Nouvelle version disponible.
          <button type="button" className="btn btn--ghost" onClick={() => setUpdateLater(true)}>
            Plus tard
          </button>
          <button type="button" className="btn btn--primary" onClick={() => void (ed ? ed.saveNow() : Promise.resolve()).then(() => updateServiceWorker(true))}>
            Mettre à jour
          </button>
        </div>
      ) : null}
      {offlineReady && !needRefresh ? (
        <div className="banner" role="status">
          L'appli AR fonctionne maintenant sans connexion.
          <button type="button" className="btn btn--ghost" onClick={() => setOfflineReady(false)}>
            OK
          </button>
        </div>
      ) : null}
    </>
  );
}
