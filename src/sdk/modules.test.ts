// Thèmes et plugins intégrés : fiches cohérentes, et le cœur (src/, server/) ne nomme aucun d'eux.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseTheme } from "./manifest.ts";
import { BUILTIN_PLUGINS, onByDefault } from "./plugins.ts";
import { DEFAULT_THEME, THEMES, themeOfHost } from "./themes.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");

function files(dir: string, exts: readonly string[]): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return n === "vendor" ? [] : files(p, exts);
    return exts.some((e) => n.endsWith(e)) ? [p] : [];
  });
}

describe("thèmes et plugins intégrés", () => {
  it("lit chaque thème, avec un seul thème par défaut", () => {
    expect(THEMES.length).toBeGreaterThan(0);
    expect(THEMES.filter((t) => t.default)).toEqual([DEFAULT_THEME]);
    expect(THEMES.map((t) => t.id).sort()).toEqual(readdirSync(path.join(ROOT, "themes")).filter((d) => statSync(path.join(ROOT, "themes", d)).isDirectory()).sort());
  });

  it("trouve les fichiers annoncés par chaque thème", () => {
    for (const t of THEMES) {
      const pub = path.join(ROOT, "themes", t.id, "public");
      const need = [...(t.files ? ["icon.svg", "favicon.svg"] : []), ...(t.logo ? [t.logo.file] : []), ...(t.footer ? [t.footer.logo] : [])];
      for (const f of need) expect(existsSync(path.join(pub, f)), `themes/${t.id}/public/${f}`).toBe(true);
    }
  });

  it("n'active d'office que des plugins qui existent", () => {
    const ids = new Set(BUILTIN_PLUGINS.map((p) => p.manifest.id));
    for (const t of THEMES) for (const id of t.plugins) expect(ids.has(id), `themes/${t.id} : plugin ${id}`).toBe(true);
    for (const p of BUILTIN_PLUGINS) expect(onByDefault(p.manifest.id, DEFAULT_THEME)).toBe(DEFAULT_THEME.plugins.includes(p.manifest.id));
  });

  it("donne le thème réclamé par une adresse, sinon aucun", () => {
    for (const t of THEMES.filter((x) => x.host)) expect(themeOfHost(`${t.id}.exemple.fr`)?.id ?? t.id).toBe(t.id);
    expect(themeOfHost("adresse-sans-theme.invalid")).toBeNull();
  });

  it("réserve l'adresse d'un thème à ce thème, sauf « hostOnly: false »", () => {
    const base = { label: "T", description: "d", name: "T", tagline: "t", themeColor: "#000000", viewport: { clear: "#000000", cells: ["#111111", "#222222"], meters: ["#333333", "#444444"] } };
    expect(parseTheme("essai", { ...base, host: "^essai\\." }).hostOnly).toBe(true);
    expect(parseTheme("essai", { ...base, host: "^essai\\.", hostOnly: false }).hostOnly).toBe(false);
    expect(parseTheme("essai", base).hostOnly).toBe(false);
    expect(() => parseTheme("essai", { ...base, hostOnly: "oui" })).toThrow();
  });

  it("réserve un template « private » à son adresse, qui doit exister", () => {
    const base = { label: "T", description: "d", name: "T", tagline: "t", themeColor: "#000000", viewport: { clear: "#000000", cells: ["#111111", "#222222"], meters: ["#333333", "#444444"] } };
    expect(parseTheme("essai", base).private).toBe(false);
    expect(parseTheme("essai", { ...base, host: "^essai\\.", private: true }).private).toBe(true);
    expect(() => parseTheme("essai", { ...base, private: true })).toThrow();
    expect(() => parseTheme("essai", { ...base, host: "^essai\\.", private: "oui" })).toThrow();
  });

  it("laisse le cœur sans aucun nom de thème ni de plugin", () => {
    // Noms à chercher : thèmes (hors thème par défaut, qui est l'appli elle-même) et plugins (dossier et identifiant).
    const names = new Set<string>();
    for (const t of THEMES) if (!t.default) names.add(t.id);
    for (const p of BUILTIN_PLUGINS) {
      names.add(p.dir);
      names.add(p.manifest.id);
    }
    // Le SDK de la plateforme d'hébergement (src/lib/, généré par elle) porte son nom, comme son chemin d'import et les
    // variables qu'elle pose (OKTO_…).
    const sdk = path.join(ROOT, "src/lib");
    const core = [...files(path.join(ROOT, "src"), [".ts", ".tsx", ".css", ".html", ".md"]), ...files(path.join(ROOT, "server"), [".ts"])].filter((f) => f !== path.join(ROOT, "src/sdk/modules.test.ts") && !f.startsWith(sdk + path.sep));
    const found: string[] = [];
    for (const f of core) {
      const text = readFileSync(f, "utf8").replaceAll("../src/lib/okto.js", "").replace(/\bOKTO_[A-Z_]+/g, "");
      for (const n of names) {
        const esc = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        // Nom court (3 lettres ou moins) : entre guillemets seulement ; sinon comme mot, en minuscules ou capitales.
        const re = n.length <= 3 ? new RegExp(`["'\`/]${esc}["'\`/]`) : new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`, "i");
        if (re.test(text)) found.push(`${path.relative(ROOT, f)} : ${n}`);
      }
    }
    expect(found).toEqual([]);
  });
});
