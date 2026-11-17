// Choix de la version d'une vidéo selon le navigateur du visiteur.
import { describe, expect, it } from "vitest";
import type { Asset } from "./model.ts";
import { prefersHevcAlpha, videoFileFor } from "./views.ts";

const UA = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
  iphoneChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1",
  ipad: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
  macChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
};

describe("version iPhone des vidéos", () => {
  it("WebKit (Safari, tous les navigateurs iPhone, iPad) prend la version HEVC", () => {
    expect(prefersHevcAlpha(UA.iphone, 5)).toBe(true);
    expect(prefersHevcAlpha(UA.iphoneChrome, 5)).toBe(true);
    expect(prefersHevcAlpha(UA.ipad, 5)).toBe(true);
    expect(prefersHevcAlpha(UA.macSafari, 0)).toBe(true);
  });
  it("Chrome, Edge et Android gardent le WebM", () => {
    expect(prefersHevcAlpha(UA.macChrome, 0)).toBe(false);
    expect(prefersHevcAlpha(UA.android, 5)).toBe(false);
    expect(prefersHevcAlpha(UA.edge, 0)).toBe(false);
  });
  it("sans version iPhone, tout le monde lit la version principale", () => {
    const a: Asset = { id: 1, name: "v", file: "v.webm", kind: "Video" };
    expect(videoFileFor(a, true)).toBe("v.webm");
    expect(videoFileFor({ ...a, alt: "v.mov" }, true)).toBe("v.mov");
    expect(videoFileFor({ ...a, alt: "v.mov" }, false)).toBe("v.webm");
  });
});
