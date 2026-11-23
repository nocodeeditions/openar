import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { compareVersions, kindsLabel, parsePluginManifest, readPluginArchive } from "./arplugin.ts";

const FICHE = { format: "arplugin/1", id: "fr.mmi.rebond", name: "Rebond", version: "1.0.0", author: "Promo MMI", kinds: ["behavior"], minApp: "0.16.0" };
const archive = (files: Record<string, string>) => zipSync(Object.fromEntries(Object.entries(files).map(([n, c]) => [n, strToU8(c)])));

describe("plugins (.arplugin)", () => {
  it("compare les versions", () => {
    expect(compareVersions("0.16.0", "0.15.9")).toBe(1);
    expect(compareVersions("0.16.0", "0.16.0")).toBe(0);
    expect(compareVersions("0.9.3", "0.16.0")).toBe(-1);
  });

  it("lit une fiche valide et en déduit les valeurs par défaut", () => {
    const r = parsePluginManifest({ id: "a.b", name: " Mon   plugin ", version: "2.1.0", kinds: ["import", "import", "target"] }, "0.16.0");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.manifest.name).toBe("Mon plugin");
    expect(r.manifest.kinds).toEqual(["import", "target"]);
    expect(r.manifest.main).toBe("main.js");
    expect(kindsLabel(r.manifest.kinds)).toBe("Format d'import, Cible de publication");
  });

  it("refuse une fiche incomplète ou trop récente", () => {
    expect(parsePluginManifest([], "0.16.0").ok).toBe(false);
    expect(parsePluginManifest({ ...FICHE, id: "Mon Plugin" }, "0.16.0").ok).toBe(false);
    expect(parsePluginManifest({ ...FICHE, version: "1.0" }, "0.16.0").ok).toBe(false);
    expect(parsePluginManifest({ ...FICHE, kinds: ["magie"] }, "0.16.0").ok).toBe(false);
    expect(parsePluginManifest({ ...FICHE, format: "arplugin/9" }, "0.16.0").ok).toBe(false);
    expect(parsePluginManifest({ ...FICHE, main: "../x.js" }, "0.16.0").ok).toBe(false);
    const old = parsePluginManifest(FICHE, "0.15.6");
    expect(old.ok).toBe(false);
    if (!old.ok) expect(old.error).toContain("0.16.0");
  });

  it("lit une archive, à plat ou dans un dossier", () => {
    const flat = readPluginArchive(archive({ "plugin.json": JSON.stringify(FICHE), "main.js": "export default {}" }), "0.16.0");
    expect(flat.ok && flat.manifest.id).toBe("fr.mmi.rebond");
    const nested = readPluginArchive(archive({ "rebond/plugin.json": JSON.stringify(FICHE), "rebond/main.js": "", "__MACOSX/rebond/._main.js": "" }), "0.16.0");
    expect(nested.ok && nested.files).toBe(2);
  });

  it("refuse une archive sans fiche, sans code, piégée ou qui n'est pas un zip", () => {
    expect(readPluginArchive(archive({ "main.js": "" }), "0.16.0").ok).toBe(false);
    const noMain = readPluginArchive(archive({ "plugin.json": JSON.stringify(FICHE) }), "0.16.0");
    expect(!noMain.ok && noMain.error).toContain("main.js");
    expect(readPluginArchive(archive({ "plugin.json": "{ pas du json", "main.js": "" }), "0.16.0").ok).toBe(false);
    expect(readPluginArchive(archive({ "plugin.json": JSON.stringify(FICHE), "main.js": "", "../evil.js": "" }), "0.16.0").ok).toBe(false);
    expect(readPluginArchive(strToU8("bonjour"), "0.16.0").ok).toBe(false);
  });
});
