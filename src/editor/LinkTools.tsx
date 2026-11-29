// Lien publié : ouvrir, copier, QR code à l'écran ou à télécharger en SVG (Publier, accueil, plugins de publication).

import { Copy, Download, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { useState } from "react";
import { download } from "../export/webar.ts";

/** Télécharge le QR code d'une adresse en SVG (vectoriel : net à toutes les tailles, pour l'impression). */
export async function downloadQrSvg(url: string, file: string): Promise<void> {
  const svg = await QRCode.toString(url, { type: "svg", margin: 1 });
  download(new Blob([svg], { type: "image/svg+xml" }), file);
}

/**
 * Lien à ouvrir, copier, montrer en QR code ou télécharger en QR code SVG (`file` : nom du fichier). `withQr` false :
 * ouvrir et copier seulement (lien secondaire, qui ne doit pas concurrencer le QR code principal).
 */
export function LinkTools({ url, label, file = "qrcode.svg", withQr = true }: { url: string; label: string; file?: string; withQr?: boolean }) {
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);

  const toggleQr = async () => {
    if (qr) return setQr("");
    setQr(await QRCode.toDataURL(url, { margin: 1, width: 320 }));
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <div className="file-row">
        <a className="file-row__name test-ready__link" href={url} target="_blank" rel="noreferrer">
          {url}
        </a>
        <button type="button" className="icon-btn" aria-label={`Copier le lien ${label}`} title={copied ? "Copié" : "Copier le lien"} onClick={() => void copy()}>
          <Copy size={16} />
        </button>
        {withQr ? (
          <>
        <button type="button" className="icon-btn" aria-pressed={qr !== ""} aria-label={`QR code ${label}`} title="QR code" onClick={() => void toggleQr()}>
          <QrCode size={16} />
        </button>
        <button type="button" className="icon-btn" aria-label={`Télécharger le QR code ${label} (SVG)`} title="Télécharger le QR code (SVG)" onClick={() => void downloadQrSvg(url, file)}>
          <Download size={16} />
        </button>
          </>
        ) : null}
      </div>
      {qr ? <img className="publish-link__qr" src={qr} alt={`QR code vers ${url}`} width={180} height={180} /> : null}
    </>
  );
}
