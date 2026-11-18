// Fusion de fichiers de suivi MindAR (.mind) : un seul fichier, plusieurs images repères.
// Un .mind est un objet MessagePack { v, dataList: [image, image, …] }. On recopie les octets de chaque image telle
// quelle (sans les décoder) dans une seule liste ; MindAR numérote alors les images dans l'ordre des fichiers.
// (addImageTargetsFromBuffer remplace les images suivies : il faut tout lui donner en une fois.)

export interface MergedMind {
  buffer: ArrayBuffer;
  /** Nombre d'images apportées par chaque fichier, dans l'ordre (en général 1). */
  counts: number[];
}

function u8(b: Uint8Array, p: number): number {
  const v = b[p];
  if (v === undefined) throw new Error("fichier de suivi tronqué");
  return v;
}

function be(b: Uint8Array, p: number, n: number): number {
  let v = 0;
  for (let i = 0; i < n; i++) v = v * 256 + u8(b, p + i);
  return v;
}

function skipN(b: Uint8Array, p: number, n: number): number {
  let q = p;
  for (let i = 0; i < n; i++) q = skip(b, q);
  return q;
}

/** Position juste après la valeur MessagePack qui commence à `p`. */
function skip(b: Uint8Array, p: number): number {
  const t = u8(b, p);
  if (t <= 0x7f || t >= 0xe0) return p + 1;
  if (t <= 0x8f) return skipN(b, p + 1, (t & 0x0f) * 2);
  if (t <= 0x9f) return skipN(b, p + 1, t & 0x0f);
  if (t <= 0xbf) return p + 1 + (t & 0x1f);
  switch (t) {
    case 0xc0:
    case 0xc2:
    case 0xc3:
      return p + 1;
    case 0xc4:
      return p + 2 + be(b, p + 1, 1);
    case 0xc5:
      return p + 3 + be(b, p + 1, 2);
    case 0xc6:
      return p + 5 + be(b, p + 1, 4);
    case 0xc7:
      return p + 3 + be(b, p + 1, 1);
    case 0xc8:
      return p + 4 + be(b, p + 1, 2);
    case 0xc9:
      return p + 6 + be(b, p + 1, 4);
    case 0xca:
      return p + 5;
    case 0xcb:
      return p + 9;
    case 0xcc:
    case 0xd0:
      return p + 2;
    case 0xcd:
    case 0xd1:
      return p + 3;
    case 0xce:
    case 0xd2:
      return p + 5;
    case 0xcf:
    case 0xd3:
      return p + 9;
    case 0xd4:
      return p + 3;
    case 0xd5:
      return p + 4;
    case 0xd6:
      return p + 6;
    case 0xd7:
      return p + 10;
    case 0xd8:
      return p + 18;
    case 0xd9:
      return p + 2 + be(b, p + 1, 1);
    case 0xda:
      return p + 3 + be(b, p + 1, 2);
    case 0xdb:
      return p + 5 + be(b, p + 1, 4);
    case 0xdc:
      return skipN(b, p + 3, be(b, p + 1, 2));
    case 0xdd:
      return skipN(b, p + 5, be(b, p + 1, 4));
    case 0xde:
      return skipN(b, p + 3, be(b, p + 1, 2) * 2);
    case 0xdf:
      return skipN(b, p + 5, be(b, p + 1, 4) * 2);
    default:
      throw new Error("fichier de suivi illisible");
  }
}

/** Nombre d'éléments d'une table (map) ou d'une liste (array), et position du premier. */
function header(b: Uint8Array, p: number, kind: "map" | "array"): [number, number] {
  const t = u8(b, p);
  if (kind === "map") {
    if (t >= 0x80 && t <= 0x8f) return [t & 0x0f, p + 1];
    if (t === 0xde) return [be(b, p + 1, 2), p + 3];
    if (t === 0xdf) return [be(b, p + 1, 4), p + 5];
  } else {
    if (t >= 0x90 && t <= 0x9f) return [t & 0x0f, p + 1];
    if (t === 0xdc) return [be(b, p + 1, 2), p + 3];
    if (t === 0xdd) return [be(b, p + 1, 4), p + 5];
  }
  throw new Error("fichier de suivi illisible");
}

/** Clé texte et position de la valeur qui la suit. */
function key(b: Uint8Array, p: number): [string, number] {
  const t = u8(b, p);
  let len: number;
  let start: number;
  if (t >= 0xa0 && t <= 0xbf) [len, start] = [t & 0x1f, p + 1];
  else if (t === 0xd9) [len, start] = [be(b, p + 1, 1), p + 2];
  else if (t === 0xda) [len, start] = [be(b, p + 1, 2), p + 3];
  else return ["", skip(b, p)];
  return [new TextDecoder().decode(b.subarray(start, start + len)), start + len];
}

function parseMind(b: Uint8Array): { version: Uint8Array; items: Uint8Array[] } {
  const [n, p0] = header(b, 0, "map");
  let p = p0;
  let version: Uint8Array | null = null;
  let items: Uint8Array[] | null = null;
  for (let i = 0; i < n; i++) {
    const [k, pv] = key(b, p);
    const end = skip(b, pv);
    if (k === "v") version = b.subarray(pv, end);
    else if (k === "dataList") {
      const [m, q0] = header(b, pv, "array");
      let q = q0;
      items = [];
      for (let j = 0; j < m; j++) {
        const e = skip(b, q);
        items.push(b.subarray(q, e));
        q = e;
      }
    }
    p = end;
  }
  if (!version || !items) throw new Error("fichier de suivi illisible");
  return { version, items };
}

const textKey = (s: string): Uint8Array => {
  const k = new TextEncoder().encode(s);
  return Uint8Array.of(0xa0 | k.length, ...k);
};

function arrayHeader(n: number): Uint8Array {
  if (n < 16) return Uint8Array.of(0x90 | n);
  if (n < 65536) return Uint8Array.of(0xdc, n >> 8, n & 0xff);
  return Uint8Array.of(0xdd, n >>> 24, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff);
}

export function mergeMindFiles(files: ArrayBuffer[]): MergedMind {
  const parsed = files.map((f) => parseMind(new Uint8Array(f)));
  const first = parsed[0];
  if (!first) throw new Error("aucun fichier de suivi");
  const items = parsed.flatMap((x) => x.items);
  const parts = [Uint8Array.of(0x82), textKey("v"), first.version, textKey("dataList"), arrayHeader(items.length), ...items];
  const out = new Uint8Array(parts.reduce((s, a) => s + a.length, 0));
  let o = 0;
  for (const a of parts) {
    out.set(a, o);
    o += a.length;
  }
  return { buffer: out.buffer, counts: parsed.map((x) => x.items.length) };
}
