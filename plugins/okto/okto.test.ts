import { describe, expect, it } from "vitest";
import { pkceChallenge } from "./auth.ts";
import { parseOktoPublish } from "./data.ts";

describe("plugin okto.it", () => {
  it("calcule le code_challenge PKCE S256 (exemple de la RFC 7636)", async () => {
    expect(await pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });

  it("lit l'appli okto.it notée dans le projet et son espace, refuse une adresse non https", () => {
    const okto = { app: "cmabc123def456ghi789", url: "https://zsv8zxxe.app.okto.page", published_at: "2026-11-22T20:00:00.000Z", space: "cmw0cjqxc000101s9wlplax0s" };
    expect(parseOktoPublish(okto)).toEqual(okto);
    expect(parseOktoPublish({ ...okto, url: "http://x" })).toBeNull();
    expect(parseOktoPublish({ ...okto, app: "../x" })).toBeNull();
    expect(parseOktoPublish(undefined)).toBeNull();
    // Espace inconnu ou refusé : retrouvé à la publication suivante.
    expect(parseOktoPublish({ app: okto.app, url: okto.url, published_at: okto.published_at })).toEqual({ ...okto, space: "" });
    expect(parseOktoPublish({ ...okto, space: "../../x" })?.space).toBe("");
  });
});
