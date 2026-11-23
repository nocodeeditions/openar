/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { oktoFiles } from "./vite.okto.ts";
import { sonarFiles } from "./vite.sonar.ts";

// ---------- icônes PNG (192 et 512) dessinées à la construction, d'après public/icon.svg ----------
// Pas de fichier binaire dans le dépôt : changer une couleur ici change toutes les icônes.

type Pt = readonly [number, number];
type Rgb = readonly [number, number, number];
const ICON = { bg: [0x17, 0x18, 0x1b] as Rgb, line: [0xf4, 0xf4, 0xf6] as Rgb, dot: [0xff, 0xb5, 0x47] as Rgb };
const HEX: readonly Pt[] = [
  [256, 92],
  [404, 178],
  [404, 334],
  [256, 420],
  [108, 334],
  [108, 178],
];
const OUTLINE: readonly (readonly [Pt, Pt])[] = HEX.map((p, i) => [p, HEX[(i + 1) % HEX.length] ?? p] as const);
const INNER: readonly (readonly [Pt, Pt])[] = [
  [
    [108, 178],
    [256, 264],
  ],
  [
    [256, 264],
    [404, 178],
  ],
  [
    [256, 264],
    [256, 420],
  ],
];

function segDist(x: number, y: number, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

/** Couleur (et opacité) du logo au point (x, y), dans le repère 512 × 512 de icon.svg. */
function iconSample(x: number, y: number): [number, number, number, number] {
  const r = 112;
  const cx = Math.min(Math.max(x, r), 512 - r);
  const cy = Math.min(Math.max(y, r), 512 - r);
  if (x < 0 || y < 0 || x > 512 || y > 512 || (x - cx) ** 2 + (y - cy) ** 2 > r * r) return [0, 0, 0, 0];
  if (Math.hypot(x - 256, y - 264) <= 34) return [...ICON.dot, 1];
  if (OUTLINE.some(([a, b]) => segDist(x, y, a, b) <= 14)) return [...ICON.line, 1];
  if (INNER.some(([a, b]) => segDist(x, y, a, b) <= 14)) {
    const k = 0.55;
    return [ICON.line[0] * k + ICON.bg[0] * (1 - k), ICON.line[1] * k + ICON.bg[1] * (1 - k), ICON.line[2] * k + ICON.bg[2] * (1 - k), 1];
  }
  return [...ICON.bg, 1];
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of data) c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** Icône carrée de `size` pixels, en PNG (RVBA, anticrénelée par 4 × 4 échantillons par pixel). */
function drawIconPng(size: number): Buffer {
  const S = 4;
  const k = 512 / size;
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let py = 0; py < size; py++) {
    const row = py * (size * 4 + 1);
    rows[row] = 0; // pas de filtre
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const c = iconSample((px + (sx + 0.5) / S) * k, (py + (sy + 0.5) / S) * k);
          r += c[0] * c[3];
          g += c[1] * c[3];
          b += c[2] * c[3];
          a += c[3];
        }
      }
      const o = row + 1 + px * 4;
      rows[o] = a ? Math.round(r / a) : 0;
      rows[o + 1] = a ? Math.round(g / a) : 0;
      rows[o + 2] = a ? Math.round(b / a) : 0;
      rows[o + 3] = Math.round((a / (S * S)) * 255);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8 bits par canal
  ihdr[9] = 6; // RVBA
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pngChunk("IHDR", ihdr), pngChunk("IDAT", deflateSync(rows)), pngChunk("IEND", new Uint8Array(0))]);
}

function iconPngs(): Plugin {
  return {
    name: "ar-icon-png",
    apply: "build",
    generateBundle() {
      for (const size of [192, 512]) this.emitFile({ type: "asset", fileName: `icon-${size}.png`, source: drawIconPng(size) });
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    iconPngs(),
    // Template Sonar : polices et icônes PNG dans dist/sonar/ (le reste de public/sonar/ est copié tel quel).
    sonarFiles({ dir: "sonar/", css: "fonts.css", font: "jost.woff2", icons: true }),
    // Template Okto.it : polices Comfortaa et Open Sans, icônes PNG dans dist/okto/ (public/okto/ est copié tel quel).
    oktoFiles({ dir: "okto/", css: "fonts.css", prefix: "", icons: true }),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icon.svg", "runtime/**/*"],
      manifest: {
        name: "AR",
        short_name: "AR",
        description: "Créer des expériences de réalité augmentée, même hors ligne",
        lang: "fr",
        display: "standalone",
        background_color: "#17181b",
        theme_color: "#17181b",
        icons: [
          { src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,json}"],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        // Les liens de test, les pages publiées dans le bucket NoCode et l'API sont toujours servis par le serveur, jamais
        // par la page de l'éditeur mise en cache. okto-login.html (retour de la connexion okto.it, avec ?code=…) non plus.
        navigateFallbackDenylist: [/^\/test\//, /^\/v\//, /^\/api\//, /^\/okto-login\.html/],
      },
    }),
  ],
  // MindAR (tfjs) importe node-fetch dans une branche réservée à Node.
  resolve: { alias: { "node-fetch": fileURLToPath(new URL("./src/vendor/node-stub.ts", import.meta.url)) } },
  // Worker de compilation des images repères (src/editor/target-worker.ts) : module ES, comme l'appli.
  worker: { format: "es" },
  build: { target: "es2022", chunkSizeWarningLimit: 1500 },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
