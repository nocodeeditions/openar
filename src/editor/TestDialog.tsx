// « Tester sur mon téléphone » : envoie la scène au serveur de l'appli et donne un QR code valable 10 minutes.
// Seule exception à l'appli sans état : le test est gardé 10 minutes sur le serveur, puis effacé tout seul. Seuls
// scene.json, scene.usdz et assets/ partent : le lecteur est celui du serveur.

import { Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { useState } from "react";
import { loadTarget, saveTarget } from "../export/target.ts";
import { HelpLink } from "../help/HelpDialog.tsx";
import { buildExport, exportZip } from "../export/webar.ts";
import { projectCover } from "./cover.ts";
import { mb } from "./media-import.ts";
import { prepareTargets } from "./prepare.ts";
import { type Editor } from "./state.ts";
import { Field, Modal } from "./ui.tsx";

type State = { kind: "idle" } | { kind: "busy"; msg: string } | { kind: "error"; msg: string } | { kind: "ready"; url: string; qr: string; expiresAt: string; size: number };

export function TestDialog({ ed, open, onClose }: { ed: Editor; open: boolean; onClose: () => void }) {
  // Même clé que la diffusion (AR_TEST_KEY sur le serveur).
  const [key, setKey] = useState(() => loadTarget().key);
  const [state, setState] = useState<State>({ kind: "idle" });

  const run = async () => {
    try {
      if (!navigator.onLine) throw new Error("Pas de connexion : le test en ligne demande Internet.");
      const step = (msg: string) => setState({ kind: "busy", msg });
      await prepareTargets(ed, step);
      // Miniature du cartel : image importée ou image cible (la capture de la vue 3D n'est faite qu'à la publication).
      const cover = await projectCover(ed.get().project, ed.store, null);
      const { files } = await buildExport(ed.get().project, ed.store, { assetUrl: ed.assetUrl, quickLook: true, cover, onStep: step });
      const keep = files.filter((f) => f.path === "scene.json" || f.path === "scene.usdz" || f.path.startsWith("assets/"));
      const zip = await exportZip(keep);
      step(`Envoi (${mb(zip.size)})…`);
      const res = await fetch(new URL("api/tests", document.baseURI), {
        method: "POST",
        headers: { authorization: `Bearer ${key.trim()}`, "content-type": "application/zip" },
        body: zip,
      });
      const body: unknown = await res.json().catch(() => null);
      const field = (k: string): unknown => (typeof body === "object" && body !== null ? Reflect.get(body, k) : undefined);
      if (res.status === 404 || res.status === 405) throw new Error("Le test en ligne n'est pas disponible sur cette version de l'appli (sans serveur).");
      if (!res.ok) {
        const err = field("error");
        throw new Error(typeof err === "string" ? err : `Envoi refusé (${res.status}).`);
      }
      const p = field("path");
      const expiresAt = field("expiresAt");
      if (typeof p !== "string" || typeof expiresAt !== "string") throw new Error("Réponse inattendue du serveur.");
      const t = loadTarget();
      if (t.key !== key.trim()) saveTarget({ ...t, key: key.trim() });
      const url = new URL(p, document.baseURI).href;
      const qr = await QRCode.toDataURL(url, { margin: 1, width: 320 });
      setState({ kind: "ready", url, qr, expiresAt, size: zip.size });
    } catch (e) {
      setState({ kind: "error", msg: e instanceof Error ? e.message : String(e) });
    }
  };

  const busy = state.kind === "busy";
  return (
    <Modal open={open} onClose={onClose} title="Tester sur mon téléphone">
      <p className="muted">La scène est envoyée sur le serveur de l'appli. Scannez le QR code avec le téléphone pour l'essayer en réalité augmentée ; le lien est valable 10 minutes, puis il s'efface tout seul.</p>
      <Field label="Clé de test" hint="Donnée par l'administrateur de l'appli ; gardée sur cet ordinateur (la même que pour la diffusion).">
        <input className="input" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
      </Field>
      <button type="button" className="btn btn--primary" disabled={busy || !key.trim()} onClick={() => void run()}>
        <Smartphone size={18} /> {state.kind === "ready" ? "Créer un nouveau lien" : "Créer le lien de test"}
      </button>
      {state.kind === "busy" || state.kind === "error" ? (
        <p className={`status status--${state.kind === "busy" ? "info" : "error"}`} role="status" aria-live="polite">
          {state.msg}
        </p>
      ) : null}
      {state.kind === "ready" ? (
        <div className="test-ready">
          <img src={state.qr} alt={`QR code vers ${state.url}`} width={200} height={200} />
          <div className="stack">
            <a href={state.url} target="_blank" rel="noreferrer" className="test-ready__link">
              {state.url}
            </a>
            <p className="muted small">
              Valable 10 minutes, jusqu'à {new Date(state.expiresAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} · {mb(state.size)} envoyés.
            </p>
            <p className="muted small">Une modification de la scène demande un nouveau lien.</p>
          </div>
        </div>
      ) : null}
      <div className="modal__actions">
        <HelpLink page="tester" text />
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Fermer
        </button>
      </div>
    </Modal>
  );
}
