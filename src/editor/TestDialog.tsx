// « Tester sur mon téléphone » : envoie la scène au serveur de l'appli et donne un QR code valable un temps limité.
// Seuls scene.json, scene.usdz et assets/ partent : le lecteur est celui du serveur.

import { Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { useState } from "react";
import { buildExport, exportZip } from "../export/webar.ts";
import { type Editor } from "./state.ts";
import { mb } from "./media-import.ts";
import { Field, Modal, Select } from "./ui.tsx";

type Ttl = "1h" | "24h" | "7d";
const TTL_LABEL: Record<Ttl, string> = { "1h": "1 heure", "24h": "24 heures", "7d": "7 jours" };
const TTLS: readonly Ttl[] = ["1h", "24h", "7d"];
const KEY_STORE = "ar:test-key";

function readKey(): string {
  try {
    return localStorage.getItem(KEY_STORE) ?? "";
  } catch {
    return "";
  }
}
function saveKey(k: string): void {
  try {
    localStorage.setItem(KEY_STORE, k);
  } catch {
    // stockage indisponible (navigation privée) : la clé sera redemandée
  }
}

type State = { kind: "idle" } | { kind: "busy"; msg: string } | { kind: "error"; msg: string } | { kind: "ready"; url: string; qr: string; expiresAt: string; size: number };

export function TestDialog({ ed, open, onClose }: { ed: Editor; open: boolean; onClose: () => void }) {
  const [ttl, setTtl] = useState<Ttl>("24h");
  const [key, setKey] = useState(readKey);
  const [state, setState] = useState<State>({ kind: "idle" });

  const run = async () => {
    try {
      if (!navigator.onLine) throw new Error("Pas de connexion : le test en ligne demande Internet.");
      await ed.saveNow();
      for (const a of ed.pendingTargets()) {
        await ed.prepareTarget(a.id, (pc) => setState({ kind: "busy", msg: `Préparation du suivi de l'image « ${a.name} » : ${Math.round(pc)} %` }));
      }
      await ed.saveNow();
      const { files } = await buildExport(ed.get().project, ed.store, { assetUrl: ed.assetUrl, quickLook: true, onStep: (msg) => setState({ kind: "busy", msg }) });
      const keep = files.filter((f) => f.path === "scene.json" || f.path === "scene.usdz" || f.path.startsWith("assets/"));
      const zip = await exportZip(keep);
      setState({ kind: "busy", msg: `Envoi (${mb(zip.size)})…` });
      const res = await fetch(new URL(`api/tests?ttl=${ttl}`, document.baseURI), {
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
      saveKey(key.trim());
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
      <p className="muted">La scène est envoyée sur le serveur de l'appli. Scannez le QR code avec le téléphone pour l'essayer en réalité augmentée ; le lien s'efface tout seul à la fin de la durée choisie.</p>
      <div className="row row--wrap">
        <Field label="Durée du lien">
          <Select value={ttl} options={TTLS.map((t) => ({ value: t, label: TTL_LABEL[t] }))} onChange={setTtl} />
        </Field>
        <Field label="Clé de test" hint="Donnée par Okto ; gardée sur cet ordinateur.">
          <input className="input" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
        </Field>
      </div>
      <button type="button" className="btn btn--primary" disabled={busy || !key.trim()} onClick={() => void run()}>
        <Smartphone size={18} /> {state.kind === "ready" ? "Créer un nouveau lien" : "Créer le lien de test"}
      </button>
      {state.kind === "busy" || state.kind === "error" ? <p className={`status status--${state.kind === "busy" ? "info" : "error"}`}>{state.msg}</p> : null}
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
    </Modal>
  );
}
