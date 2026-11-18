// « Tester sur mon téléphone » : dépose la scène sur la cible de diffusion (voir « Diffusion ») et donne un QR code
// valable un temps limité. Le test est effacé de la cible lors d'un envoi suivant, une fois expiré.

import { Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { useState } from "react";
import { sendTest } from "../export/publish.ts";
import { publicBase, targetProblem } from "../export/target.ts";
import { mb } from "./media-import.ts";
import { prepareTargets } from "./prepare.ts";
import { type Editor } from "./state.ts";
import { TargetDialog, TargetSummary, useTarget } from "./TargetDialog.tsx";
import { Field, Modal, Select } from "./ui.tsx";

type Ttl = "1h" | "24h" | "7d";
const TTL_LABEL: Record<Ttl, string> = { "1h": "1 heure", "24h": "24 heures", "7d": "7 jours" };
const TTL_SECONDS: Record<Ttl, number> = { "1h": 3600, "24h": 86_400, "7d": 7 * 86_400 };
const TTLS: readonly Ttl[] = ["1h", "24h", "7d"];

type State = { kind: "idle" } | { kind: "busy"; msg: string } | { kind: "error"; msg: string } | { kind: "ready"; url: string; qr: string; expiresAt: string; size: number };

export function TestDialog({ ed, open, onClose }: { ed: Editor; open: boolean; onClose: () => void }) {
  const [ttl, setTtl] = useState<Ttl>("24h");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [settings, setSettings] = useState(false);
  const target = useTarget();
  const ready = targetProblem(target) === "";

  const run = async () => {
    try {
      if (!navigator.onLine) throw new Error("Pas de connexion : le test en ligne demande Internet.");
      const step = (msg: string) => setState({ kind: "busy", msg });
      await prepareTargets(ed, step);
      const r = await sendTest(target, { project: ed.get().project, store: ed.store, assetUrl: ed.assetUrl, ttl: TTL_SECONDS[ttl], onStep: step });
      const url = `${publicBase(target)}${r.path}`;
      const qr = await QRCode.toDataURL(url, { margin: 1, width: 320 });
      setState({ kind: "ready", url, qr, expiresAt: r.expiresAt, size: r.size });
    } catch (e) {
      setState({ kind: "error", msg: e instanceof Error ? e.message : String(e) });
    }
  };

  const busy = state.kind === "busy";
  return (
    <Modal open={open} onClose={onClose} title="Tester sur mon téléphone">
      <p className="muted">La scène est déposée sur la cible de diffusion. Scannez le QR code avec le téléphone pour l'essayer en réalité augmentée ; le lien expire à la fin de la durée choisie.</p>
      <TargetSummary t={target} onSettings={() => setSettings(true)} />
      <Field label="Durée du lien">
        <Select value={ttl} options={TTLS.map((t) => ({ value: t, label: TTL_LABEL[t] }))} onChange={setTtl} />
      </Field>
      <button type="button" className="btn btn--primary" disabled={busy || !ready} onClick={() => void run()}>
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
              Valable jusqu'au {new Date(state.expiresAt).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} · {mb(state.size)} envoyés.
            </p>
            <p className="muted small">Une modification de la scène demande un nouveau lien.</p>
          </div>
        </div>
      ) : null}
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Fermer
        </button>
      </div>
      <TargetDialog open={settings} onClose={() => setSettings(false)} />
    </Modal>
  );
}
