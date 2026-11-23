// Onglet « Plugins » de la fenêtre Réglages : ajouter un plugin (.arplugin, voir src/sdk/arplugin.ts) par le bouton
// ou en le déposant sur l'onglet, puis l'activer, le désactiver ou le retirer. Avant l'installation, une fenêtre montre
// la fiche du plugin et prévient qu'un plugin est du code. L'appli garde les plugins sur ce poste
// (src/storage/plugins.ts) mais ne fait pas encore tourner leur code.

import { Plus, Puzzle, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { kindsLabel, PLUGIN_MAX_BYTES, readPluginArchive, type PluginManifest } from "../sdk/arplugin.ts";
import { BUILTIN_PLUGINS, setBuiltinEnabled } from "../sdk/plugins.ts";
import { installPlugin, listPlugins, PLUGINS_EVENT, removePlugin, setPluginEnabled, type InstalledPlugin } from "../storage/plugins.ts";
import { APP_VERSION } from "./Changelog.tsx";
import { useEnabledBuiltins } from "./targetPlugins.tsx";
import { Confirm, Modal, Toggle } from "./ui.tsx";

type Pending = { manifest: PluginManifest; archive: Uint8Array; replaces: string | null };

function usePlugins(): InstalledPlugin[] | null {
  const [list, setList] = useState<InstalledPlugin[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => {
      void listPlugins().then((l) => {
        if (alive) setList(l);
      });
    };
    load();
    window.addEventListener(PLUGINS_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(PLUGINS_EVENT, load);
    };
  }, []);
  return list;
}

/** Plugins fournis avec AR : activés ou désactivés, jamais retirés. */
function BuiltinPlugins() {
  const on = useEnabledBuiltins();
  if (BUILTIN_PLUGINS.length === 0) return null;
  return (
    <section className="stack">
      <h3 className="section-title">Fournis avec AR</h3>
      <ul className="template-list">
        {BUILTIN_PLUGINS.map(({ manifest: p }) => (
          <li key={p.id} className="template-choice">
            <span className="template-choice__text">
              <strong>{p.name}</strong>
              <span className="muted small">{[`Par ${p.author}`, kindsLabel(p.kinds)].join(" · ")}</span>
              <span className="muted small">{p.description}</span>
            </span>
            <span className="plugins__actions">
              <Toggle label="Activé" checked={on.has(p.id)} onChange={(v) => setBuiltinEnabled(p.id, v)} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PluginsTab() {
  const plugins = usePlugins();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [toRemove, setToRemove] = useState<InstalledPlugin | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "done"; text: string } | null>(null);
  const [over, setOver] = useState(false);

  const open = async (file: File) => {
    setMessage(null);
    if (file.size > PLUGIN_MAX_BYTES) {
      setMessage({ kind: "error", text: `« ${file.name} » est trop lourd : 5 Mo au plus.` });
      return;
    }
    const archive = new Uint8Array(await file.arrayBuffer());
    const r = readPluginArchive(archive, APP_VERSION);
    if (!r.ok) {
      setMessage({ kind: "error", text: `« ${file.name} » : ${r.error}` });
      return;
    }
    const existing = plugins?.find((p) => p.manifest.id === r.manifest.id);
    setPending({ manifest: r.manifest, archive, replaces: existing ? existing.manifest.version : null });
  };

  const install = async () => {
    if (!pending) return;
    const { manifest, archive } = pending;
    setPending(null);
    try {
      await installPlugin(manifest, archive);
      setMessage({ kind: "done", text: `« ${manifest.name} » ${manifest.version} est installé.` });
    } catch (e) {
      setMessage({ kind: "error", text: `Installation impossible : ${e instanceof Error ? e.message : String(e)}` });
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setOver(false);
    const file = e.dataTransfer.files[0];
    if (file) void open(file);
  };

  return (
    <div
      className={`plugins${over ? " is-over" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      <BuiltinPlugins />
      <h3 className="section-title">Ajoutés</h3>
      <p className="muted">
        Le logiciel est open source : des extensions peuvent s'ajouter ici (nouveaux comportements, formats d'import, cibles de publication…).
      </p>
      <div className="plugins__add">
        <button type="button" className="btn btn--ghost" onClick={() => input.current?.click()}>
          <Plus size={16} /> Ajouter un plugin…
        </button>
        <span className="muted small">Ou déposez le fichier ici.</span>
        <input
          ref={input}
          type="file"
          accept=".arplugin,.zip"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void open(file);
          }}
        />
      </div>
      <p className="muted small">
        Format : un fichier <code>.arplugin</code> (archive .zip) qui contient <code>plugin.json</code>, la fiche du plugin, et son code <code>main.js</code> ; 5 Mo au plus.
      </p>
      {message ? <p className={`status status--${message.kind}`}>{message.text}</p> : null}

      {plugins && plugins.length > 0 ? (
        <ul className="template-list">
          {plugins.map((p) => (
            <li key={p.manifest.id} className="template-choice">
              <span className="template-choice__text">
                <strong>
                  {p.manifest.name} <span className="muted small">{p.manifest.version}</span>
                </strong>
                <span className="muted small">
                  {[p.manifest.author ? `Par ${p.manifest.author}` : "", kindsLabel(p.manifest.kinds)].filter(Boolean).join(" · ")}
                </span>
                {p.manifest.description ? <span className="muted small">{p.manifest.description}</span> : null}
              </span>
              <span className="plugins__actions">
                <Toggle label="Activé" checked={p.enabled} onChange={(on) => void setPluginEnabled(p.manifest.id, on)} />
                <button type="button" className="icon-btn" aria-label={`Retirer ${p.manifest.name}`} title="Retirer" onClick={() => setToRemove(p)}>
                  <Trash2 size={16} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : plugins ? (
        <div className="plugins-empty">
          <Puzzle size={28} />
          <strong>Aucun plugin installé</strong>
        </div>
      ) : null}
      {plugins && plugins.length > 0 ? (
        <p className="muted small">Les plugins restent sur ce poste. Pour l'instant, l'appli les garde mais ne fait pas encore tourner leur code.</p>
      ) : null}

      <Modal open={pending !== null} onClose={() => setPending(null)} title={pending?.replaces ? "Mettre à jour le plugin" : "Installer le plugin"}>
        {pending ? (
          <>
            <div className="plugins__card">
              <strong>
                {pending.manifest.name} {pending.manifest.version}
              </strong>
              {pending.replaces ? <span className="muted small">Remplace la version {pending.replaces} déjà installée.</span> : null}
              {pending.manifest.author ? <span className="muted small">Par {pending.manifest.author}</span> : null}
              <span className="muted small">Ajoute : {kindsLabel(pending.manifest.kinds)}</span>
              {pending.manifest.description ? <span className="muted small">{pending.manifest.description}</span> : null}
            </div>
            <p className="warn small">
              Un plugin est du code : il tournera dans l'éditeur, avec accès à vos projets et à vos réglages de publication. N'installez que des plugins dont vous connaissez
              l'auteur.
            </p>
            <div className="modal__actions">
              <button type="button" className="btn btn--ghost" onClick={() => setPending(null)}>
                Annuler
              </button>
              <button type="button" className="btn btn--primary" onClick={() => void install()}>
                {pending.replaces ? "Mettre à jour" : "Installer"}
              </button>
            </div>
          </>
        ) : null}
      </Modal>

      <Confirm
        open={toRemove !== null}
        title="Retirer le plugin"
        message={toRemove ? `« ${toRemove.manifest.name} » sera retiré de ce poste.` : ""}
        confirmLabel="Retirer"
        danger
        onCancel={() => setToRemove(null)}
        onConfirm={() => {
          const p = toRemove;
          setToRemove(null);
          if (p) {
            void removePlugin(p.manifest.id).then(() => setMessage({ kind: "done", text: `« ${p.manifest.name} » est retiré.` }));
          }
        }}
      />
    </div>
  );
}
