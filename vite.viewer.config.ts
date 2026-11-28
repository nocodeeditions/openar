// Lecteur WebAR autonome : construit dans public/runtime/ (index.html + viewer.js + chunks/), puis copié dans
// chaque export à côté de scene.json et assets/. files.json liste les fichiers : `core` (toujours copiés), `tracking`
// (suivi d'image MindAR, 2 Mo, copiés seulement si une scène est ancrée sur une image) et `themes` (par thème, ses
// fichiers et ceux des thèmes qu'il reprend, copiés seulement pour un projet de ce thème ; build/modules.ts).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { viewerThemeFiles, viewerThemes } from "./build/modules.ts";

const pkg: unknown = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const pkgVersion: unknown = typeof pkg === "object" && pkg !== null ? Reflect.get(pkg, "version") : undefined;
const VERSION = typeof pkgVersion === "string" ? pkgVersion : "0.0.0";

/** Numéro de version de l'appli dans la page du lecteur (__AR_VERSION__) : on sait quel lecteur a été publié. */
function viewerVersion(): Plugin {
  return { name: "ar-viewer-version", transformIndexHtml: (html) => html.replaceAll("__AR_VERSION__", VERSION) };
}

function runtimeManifest(): Plugin {
  return {
    name: "ar-runtime-manifest",
    generateBundle(_options, bundle) {
      const core: string[] = [];
      const tracking: string[] = [];
      for (const [file, out] of Object.entries(bundle)) {
        if (file.startsWith("themes/")) continue;
        const isTracking = out.type === "chunk" && out.moduleIds.some((id) => id.includes("/vendor/mindar/")) && !out.isEntry;
        (isTracking ? tracking : core).push(file);
      }
      this.emitFile({ type: "asset", fileName: "files.json", source: JSON.stringify({ core: core.sort(), tracking: tracking.sort(), themes: viewerThemeFiles(Object.keys(bundle)) }, null, 2) });
    },
  };
}

export default defineConfig({
  root: "src/viewer",
  base: "./",
  publicDir: false,
  // Thèmes : runtime/themes/<id>/, chargés par la page seulement si elle a ce thème (src/viewer/index.html).
  plugins: [viewerVersion(), viewerThemes(), runtimeManifest()],
  // MindAR (tfjs) importe node-fetch dans une branche réservée à Node.
  resolve: { alias: { "node-fetch": fileURLToPath(new URL("./src/vendor/node-stub.ts", import.meta.url)) } },
  build: {
    outDir: "../../public/runtime",
    emptyOutDir: true,
    target: "es2022",
    modulePreload: false,
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      input: "src/viewer/index.html",
      output: { entryFileNames: "viewer.js", chunkFileNames: "chunks/[name]-[hash].js", assetFileNames: "[name][extname]" },
    },
  },
});
