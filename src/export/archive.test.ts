import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { megabytes, tarGz } from "./archive.ts";

/** Lecture minimale d'un tar : chemins (pax compris) et contenus. */
function readTar(tar: Uint8Array): Map<string, string> {
  const dec = new TextDecoder();
  const out = new Map<string, string>();
  const field = (b: Uint8Array, at: number, len: number) => {
    const raw = b.subarray(at, at + len);
    const end = raw.indexOf(0);
    return dec.decode(end < 0 ? raw : raw.subarray(0, end));
  };
  let off = 0;
  let long: string | null = null;
  while (off + 512 <= tar.length) {
    const h = tar.subarray(off, off + 512);
    if (h.every((x) => x === 0)) break;
    const size = parseInt(field(h, 124, 12), 8);
    const type = field(h, 156, 1);
    const data = tar.subarray(off + 512, off + 512 + size);
    off += 512 + Math.ceil(size / 512) * 512;
    if (type === "x") {
      long = /path=(.*)\n/.exec(dec.decode(data))?.[1] ?? null;
      continue;
    }
    out.set(long ?? field(h, 0, 100), dec.decode(data));
    long = null;
  }
  return out;
}

describe("archive .tar.gz", () => {
  it("fabrique une archive .tar.gz lisible, chemins longs et accents compris", async () => {
    const long = `assets/${"é".repeat(70)}.glb`;
    const blob = await tarGz([
      { path: "index.html", data: new Blob(["<!doctype html>"]) },
      { path: "chunks/mindar.js", data: new Blob(["x".repeat(1000)]) },
      { path: long, data: new Blob(["glb"]) },
    ]);
    const tar = gunzipSync(new Uint8Array(await blob.arrayBuffer()));
    const files = readTar(tar);
    expect([...files.keys()]).toEqual(["index.html", "chunks/mindar.js", long]);
    expect(files.get("index.html")).toBe("<!doctype html>");
    expect(files.get("chunks/mindar.js")).toHaveLength(1000);
    expect(files.get(long)).toBe("glb");
  });
});

describe("megabytes", () => {
  it("affiche les Ko sous 1 Mo, les Mo au-dessus", () => {
    expect(megabytes(0)).toBe("0 Ko");
    expect(megabytes(300)).toBe("1 Ko");
    expect(megabytes(420 * 1024)).toBe("420 Ko");
    expect(megabytes(1024 * 1024)).toBe("1 Mo");
    expect(megabytes(2.5 * 1024 * 1024)).toBe("2,5 Mo");
  });
});
