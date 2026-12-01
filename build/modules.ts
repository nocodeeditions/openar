// Thèmes (themes/<id>/) et plugins intégrés (plugins/<id>/) à la construction. Le cœur ne nomme aucun thème ni aucun
// plugin : tout dossier présent est pris, tout dossier retiré disparaît de l'appli.
// - Éditeur (vite.config.ts) : pour chaque thème, ses fichiers public/ dans dist/<id>/, ses icônes PNG (d'après
//   public/icon.svg), son manifeste d'appli, ses polices ; dist/themes.json pour le serveur (adresses, noms, couleurs).
//   Pour chaque plugin, ses fichiers public/ à la racine (pages de retour, par exemple), jamais servis par le service
//   worker à la place de la page de l'éditeur.
// - Lecteur (vite.viewer.config.ts) : pour chaque thème, runtime/themes/<id>/ (theme.json, viewer.css, polices), et la
//   liste de ses fichiers dans files.json (copiés dans un export seulement si le projet a ce thème).

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { parsePluginManifest } from "../src/sdk/arplugin.ts";
import { byOrder, checkThemes, parseTheme, themeChain, type ThemeManifest } from "../src/sdk/manifest.ts";
import { themeFonts } from "./fonts.ts";
import { svgIconPng } from "./svg-icon.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const THEMES_DIR = path.join(ROOT, "themes");
const PLUGINS_DIR = path.join(ROOT, "plugins");

const dirs = (base: string): string[] => (existsSync(base) ? readdirSync(base).filter((d) => !d.startsWith(".") && statSync(path.join(base, d)).isDirectory()) : []);

/** Fichiers d'un dossier, chemins relatifs avec « / », sous-dossiers compris. */
function walk(base: string, rel = ""): string[] {
  const here = path.join(base, rel);
  if (!existsSync(here)) return [];
  return readdirSync(here)
    .filter((n) => !n.startsWith("."))
    .flatMap((n) => {
      const r = rel ? `${rel}/${n}` : n;
      return statSync(path.join(base, r)).isDirectory() ? walk(base, r) : [r];
    });
}

/** Fiches des thèmes, vérifiées (un seul thème par défaut, héritages résolus), dans l'ordre des listes. */
export function loadThemes(): ThemeManifest[] {
  const all = dirs(THEMES_DIR).map((id) => parseTheme(id, JSON.parse(readFileSync(path.join(THEMES_DIR, id, "theme.json"), "utf8"))));
  checkThemes(all);
  return all.sort(byOrder);
}

/** Thèmes appliqués par un thème, de la base au thème lui-même, sans le thème par défaut (qui n'ajoute rien). */
const appliedChain = (t: ThemeManifest, all: readonly ThemeManifest[]): ThemeManifest[] => themeChain(t, all).filter((x) => !x.default);

/**
 * Thèmes dont le lecteur reprend les fichiers (viewer.css, viewer.html, polices) : la chaîne appliquée, plus le thème
 * par défaut lui-même pour sa propre page (sous html[data-template=<id>], il n'entre pas dans data-theme). Un thème qui
 * reprend le thème par défaut n'hérite pas de ses fichiers.
 */
const viewerChain = (t: ThemeManifest, all: readonly ThemeManifest[]): ThemeManifest[] => (t.default ? [t] : appliedChain(t, all));

/** Plugins intégrés : dossier, fiche plugin.json vérifiée, fichiers public/. */
export function loadPlugins(version: string): { dir: string; id: string; publicFiles: string[] }[] {
  return dirs(PLUGINS_DIR).map((dir) => {
    const parsed = parsePluginManifest(JSON.parse(readFileSync(path.join(PLUGINS_DIR, dir, "plugin.json"), "utf8")), version);
    if (!parsed.ok) throw new Error(`plugins/${dir}/plugin.json : ${parsed.error}`);
    if (!existsSync(path.join(PLUGINS_DIR, dir, "index.tsx"))) throw new Error(`plugins/${dir} : index.tsx manquant`);
    return { dir, id: parsed.manifest.id, publicFiles: walk(path.join(PLUGINS_DIR, dir, "public")) };
  });
}

/** Pages des plugins (fichiers .html de leur public/) : à exclure du repli du service worker. */
export function pluginPages(version: string): RegExp[] {
  const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return loadPlugins(version).flatMap((p) => p.publicFiles.filter((f) => f.endsWith(".html")).map((f) => new RegExp(`^/${esc(f)}`)));
}

const MIME: Record<string, string> = { svg: "image/svg+xml", html: "text/html; charset=utf-8", png: "image/png", css: "text/css", json: "application/json", js: "text/javascript", woff2: "font/woff2" };

/** Éditeur : fichiers des thèmes et des plugins (construction), et les mêmes servis par le serveur de développement. */
export function editorModules(version: string): Plugin {
  let serve = false;
  return {
    name: "ar-editor-modules",
    configResolved(config) {
      serve = config.command === "serve";
    },
    configureServer(server) {
      const themes = loadThemes();
      const plugins = loadPlugins(version);
      server.middlewares.use((req, res, next) => {
        const url = decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/").slice(1);
        let file: string | null = null;
        const [first, ...rest] = url.split("/");
        if (themes.some((t) => t.id === first) && rest.length) file = path.join(THEMES_DIR, first ?? "", "public", ...rest);
        for (const p of plugins) if (p.publicFiles.includes(url)) file = path.join(PLUGINS_DIR, p.dir, "public", url);
        if (!file || url.includes("..") || !existsSync(file)) return next();
        res.setHeader("content-type", MIME[path.extname(file).slice(1)] ?? "application/octet-stream");
        res.end(readFileSync(file));
      });
    },
    async buildStart() {
      // Serveur de développement et tests : fichiers servis par configureServer, rien à fabriquer.
      if (serve) return;
      const themes = loadThemes();
      for (const t of themes) {
        const dir = `${t.id}/`;
        if (t.files) {
          const pub = path.join(THEMES_DIR, t.id, "public");
          for (const f of walk(pub)) this.emitFile({ type: "asset", fileName: dir + f, source: readFileSync(path.join(pub, f)) });
          const svg = readFileSync(path.join(pub, "icon.svg"), "utf8");
          for (const size of [192, 512]) this.emitFile({ type: "asset", fileName: `${dir}icon-${size}.png`, source: svgIconPng(svg, size) });
          // Lecteur (/lecteur/) installé comme une appli : public/reader-icon.svg, à défaut l'icône de l'éditeur.
          const readerSvg = existsSync(path.join(pub, "reader-icon.svg")) ? readFileSync(path.join(pub, "reader-icon.svg"), "utf8") : svg;
          for (const size of [192, 512]) this.emitFile({ type: "asset", fileName: `${dir}reader-icon-${size}.png`, source: svgIconPng(readerSvg, size) });
          const manifest = {
            name: t.name,
            short_name: t.name,
            description: t.tagline.replace(/\n/g, " "),
            lang: "fr",
            start_url: "./",
            scope: "./",
            display: "standalone",
            background_color: t.themeColor,
            theme_color: t.themeColor,
            icons: [
              { src: `${dir}icon.svg`, sizes: "any", type: "image/svg+xml", purpose: "any" },
              { src: `${dir}icon-192.png`, sizes: "192x192", type: "image/png" },
              { src: `${dir}icon-512.png`, sizes: "512x512", type: "image/png" },
              { src: `${dir}icon-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
            ],
          };
          this.emitFile({ type: "asset", fileName: `${dir}manifest.webmanifest`, source: `${JSON.stringify(manifest, null, 2)}\n` });
        }
        const fonts = await themeFonts(t);
        for (const w of fonts.warnings) this.warn(w);
        for (const f of fonts.files) this.emitFile({ type: "asset", fileName: dir + f.name, source: f.source });
      }
      // Pour le serveur (server/main.ts) : thème imposé par l'adresse, page et manifeste de l'éditeur à ses couleurs.
      const server = themes.map((t) => ({ id: t.id, default: t.default, host: t.host, private: t.private, name: t.name, tagline: t.tagline, themeColor: t.themeColor, files: t.files, catalogue: t.catalogue, readerName: t.reader.name }));
      this.emitFile({ type: "asset", fileName: "themes.json", source: `${JSON.stringify(server, null, 2)}\n` });
      for (const p of loadPlugins(version)) {
        const pub = path.join(PLUGINS_DIR, p.dir, "public");
        for (const f of p.publicFiles) this.emitFile({ type: "asset", fileName: f, source: readFileSync(path.join(pub, f)) });
      }
    },
  };
}

/** Lecteur : runtime/themes/<id>/ pour chaque thème. */
export function viewerThemes(): Plugin {
  return {
    name: "ar-viewer-themes",
    apply: "build",
    async buildStart() {
      const themes = loadThemes();
      const done = new Set<string>();
      for (const t of themes) {
        const chain = appliedChain(t, themes);
        const css: string[] = [];
        let html = "";
        for (const c of viewerChain(t, themes)) {
          const dir = `themes/${c.id}/`;
          if (c.fonts.length) css.push(`${dir}fonts.css`);
          const viewerCss = path.join(THEMES_DIR, c.id, "viewer.css");
          if (existsSync(viewerCss)) css.push(`${dir}viewer.css`);
          const fragment = path.join(THEMES_DIR, c.id, "viewer.html");
          if (existsSync(fragment)) html = readFileSync(fragment, "utf8").trim();
          if (done.has(c.id)) continue;
          done.add(c.id);
          if (existsSync(viewerCss)) this.emitFile({ type: "asset", fileName: `${dir}viewer.css`, source: readFileSync(viewerCss) });
          const fonts = await themeFonts(c);
          for (const w of fonts.warnings) this.warn(w);
          for (const f of fonts.files) this.emitFile({ type: "asset", fileName: dir + f.name, source: f.source });
        }
        const page = { id: t.id, chain: chain.map((c) => c.id), themeColor: t.themeColor, css, html };
        this.emitFile({ type: "asset", fileName: `themes/${t.id}/theme.json`, source: JSON.stringify(page) });
      }
    },
  };
}

/** files.json du lecteur : fichiers de chaque thème (le sien et ceux qu'il reprend), parmi ceux de la construction. */
export function viewerThemeFiles(fileNames: readonly string[]): Record<string, string[]> {
  const themes = loadThemes();
  const out: Record<string, string[]> = {};
  for (const t of themes) {
    const ids = new Set(viewerChain(t, themes).map((c) => c.id));
    out[t.id] = fileNames
      .filter((f) => {
        const m = /^themes\/([^/]+)\/(.+)$/.exec(f);
        if (!m?.[1]) return false;
        if (m[2] === "theme.json") return m[1] === t.id;
        return ids.has(m[1]);
      })
      .sort();
  }
  return out;
}
