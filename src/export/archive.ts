// Archive .tar.gz d'un export (ustar, pax pour les chemins longs), compressée par le navigateur : pour les cibles de
// publication qui reçoivent le site en un seul envoi (plugins intégrés, par exemple).

import type { ExportFile } from "./webar.ts";

/** Taille lisible : Ko sous 1 Mo (arrondi, 1 Ko au moins), Mo au-dessus (une décimale). */
export const megabytes = (n: number): string =>
  n < 1024 * 1024 ? `${n > 0 ? Math.max(1, Math.round(n / 1024)) : 0} Ko` : `${(Math.round((n / 1024 / 1024) * 10) / 10).toLocaleString("fr-FR")} Mo`;

// ---------- archive .tar.gz ----------

const BLOCK = 512;
const enc = new TextEncoder();

function header(name: string, size: number, type: "0" | "x", prefix = ""): Uint8Array<ArrayBuffer> {
  const h = new Uint8Array(BLOCK);
  const put = (s: string, at: number, len: number) => h.set(enc.encode(s).subarray(0, len), at);
  const oct = (n: number, len: number) => `${n.toString(8).padStart(len - 1, "0")}\0`;
  put(name, 0, 100);
  put(oct(0o644, 8), 100, 8);
  put(oct(0, 8), 108, 8);
  put(oct(0, 8), 116, 8);
  put(oct(size, 12), 124, 12);
  put(oct(0, 12), 136, 12);
  h.fill(0x20, 148, 156);
  put(type, 156, 1);
  put("ustar\0", 257, 6);
  put("00", 263, 2);
  put(prefix, 345, 155);
  let sum = 0;
  for (const b of h) sum += b;
  put(`${sum.toString(8).padStart(6, "0")}\0 `, 148, 8);
  return h;
}

const padding = (n: number): Uint8Array<ArrayBuffer> => new Uint8Array((BLOCK - (n % BLOCK)) % BLOCK);

/** Enregistrement pax « <longueur> path=<chemin>\n » (la longueur compte ses propres chiffres). */
function paxPath(path: string): Uint8Array<ArrayBuffer> {
  const body = enc.encode(` path=${path}\n`).length;
  let len = body + String(body).length;
  if (String(len).length !== String(body).length) len = body + String(len).length;
  return enc.encode(`${len} path=${path}\n`);
}

/** Archive .tar (ustar, pax pour les chemins longs) des fichiers, compressée en gzip par le navigateur. */
export async function tarGz(files: readonly ExportFile[]): Promise<Blob> {
  const parts: BlobPart[] = [];
  for (const f of files) {
    const size = f.data.size;
    const bytes = enc.encode(f.path).length;
    if (bytes > 100) {
      const rec = paxPath(f.path);
      parts.push(header("PaxHeader", rec.length, "x"), rec, padding(rec.length));
    }
    parts.push(header(bytes > 100 ? f.path.slice(0, 99) : f.path, size, "0"), f.data, padding(size));
  }
  parts.push(new Uint8Array(BLOCK * 2));
  const tar = new Blob(parts);
  return new Response(tar.stream().pipeThrough(new CompressionStream("gzip"))).blob();
}
