// Polices des thèmes (theme.json, « fonts ») : téléchargées à la construction, empreinte vérifiée, licence copiée à
// côté, et une feuille fonts.css qui les déclare. Sans réseau (ou empreinte inattendue), le thème garde ses polices de
// repli : un avertissement, pas d'échec de la construction.

import { createHash } from "node:crypto";
import type { ThemeFont, ThemeManifest } from "../src/sdk/manifest.ts";

const sha256 = (b: Uint8Array): string => createHash("sha256").update(b).digest("hex");

async function download(url: string): Promise<Uint8Array> {
  let last: unknown = null;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return new Uint8Array(await res.arrayBuffer());
      last = new Error(`HTTP ${res.status}`);
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error(String(last));
}

/** Fichier de licence d'une police (« OFL-OpenSans.txt »). */
export const licenseFile = (f: ThemeFont): string => `OFL-${f.family.replace(/[^A-Za-z0-9]/g, "")}.txt`;

export interface FontOutput {
  /** Fichiers à écrire dans le dossier du thème (nom, contenu). */
  files: { name: string; source: Uint8Array | string }[];
  warnings: string[];
}

// Téléchargements partagés par les deux constructions (éditeur et lecteur) d'un même processus.
const cache = new Map<string, Promise<Uint8Array>>();
const fetchOnce = (url: string): Promise<Uint8Array> => {
  let p = cache.get(url);
  if (!p) {
    p = download(url);
    cache.set(url, p);
  }
  return p;
};

/** Polices du thème, leurs licences et fonts.css (vide si le thème n'a pas de polices). */
export async function themeFonts(t: ThemeManifest): Promise<FontOutput> {
  const out: FontOutput = { files: [], warnings: [] };
  if (t.fonts.length === 0) return out;
  const faces: string[] = [];
  for (const f of t.fonts) {
    try {
      const font = await fetchOnce(f.url);
      if (sha256(font) !== f.sha256) throw new Error("empreinte inattendue");
      out.files.push({ name: f.file, source: font }, { name: licenseFile(f), source: await fetchOnce(f.license) });
      faces.push(`@font-face{font-family:"${f.family}";font-style:normal;font-weight:${f.weights};font-display:swap;src:url("./${f.file}") format("woff2")}`);
    } catch (e) {
      out.warnings.push(`thème ${t.id} : ${f.family} non téléchargée (${e instanceof Error ? e.message : String(e)}), polices de repli`);
    }
  }
  const families = t.fonts.map((f) => f.family).join(", ");
  out.files.push({
    name: "fonts.css",
    source: [`/* Polices du thème ${t.label} : ${families} (licences : OFL-*.txt). */`, ...faces, faces.length ? "" : "/* Polices indisponibles à la construction : polices de repli. */\n"].join("\n"),
  });
  return out;
}
