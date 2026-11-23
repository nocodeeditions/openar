import { describe, expect, it } from "vitest";
import { newProject, setProjectCard } from "../core/model.ts";
import { COVER_FILE } from "../storage/project-file.ts";
import type { ProjectStore } from "../storage/store.ts";
import { buildProjectCopy, copyFolderName } from "./project-copy.ts";

/** Faux disque : seuls les fichiers de assets/ comptent ici. */
function fakeStore(files: Record<string, string>): ProjectStore {
  const fail = (): Promise<never> => Promise.reject(new Error("inutile pour ce test"));
  return {
    key: "test",
    kind: "folder",
    label: "test",
    readProject: fail,
    writeProject: fail,
    readAsset: (file) => Promise.resolve(file in files ? new Blob([files[file] ?? ""]) : null),
    writeAsset: fail,
    deleteAsset: fail,
    listAssets: () => Promise.resolve(Object.keys(files)),
    writeThumb: fail,
    readCover: () => Promise.resolve(COVER_FILE in files ? new Blob([files[COVER_FILE] ?? ""]) : null),
    writeCover: fail,
    exportDir: () => Promise.resolve(null),
  };
}

describe("Exporter : copie du projet", () => {
  it("donne le fichier .ar et tous les fichiers du projet, sans les liens de publication", async () => {
    const p = newProject("Expo / été", "Horizontal", "Léa");
    p.publish.server_id = "abc";
    p.publish.published_at = "2026-11-21";
    p.assets.push(
      { id: 1, name: "clip", file: "clip.webm", kind: "Video", alt: "clip.mov" },
      { id: 2, name: "affiche", file: "affiche.jpg", kind: "Image", target: "affiche.mind" },
      { id: 3, name: "perdu", file: "perdu.mp3", kind: "Audio" },
    );
    const { files, missing } = await buildProjectCopy(p, fakeStore({ "clip.webm": "v", "clip.mov": "m", "affiche.jpg": "i", "affiche.mind": "t" }));
    expect(copyFolderName(p)).toBe("Expo été");
    expect(files.map((f) => f.path)).toEqual(["Expo été.ar", "assets/clip.webm", "assets/clip.mov", "assets/affiche.jpg", "assets/affiche.mind"]);
    expect(missing).toEqual(["perdu (perdu.mp3)"]);
    const saved: unknown = JSON.parse(await (files[0]?.data ?? new Blob()).text());
    expect(saved).toMatchObject({ name: "Expo / été", author: "Léa", publish: {} });
    expect(saved).not.toHaveProperty("publish.server_id");
    expect(p.publish.server_id).toBe("abc"); // l'original ne change pas
  });

  it("copie la miniature importée pour le cartel", async () => {
    const p = newProject("Expo");
    setProjectCard(p, { group: false, authors: [{ name: "Léa" }], year: 2026, cover: { source: "image", shape: "square" } });
    const { files } = await buildProjectCopy(p, fakeStore({ [COVER_FILE]: "c" }));
    expect(files.map((f) => f.path)).toEqual(["Expo.ar", "miniature.jpg"]);
  });
});
