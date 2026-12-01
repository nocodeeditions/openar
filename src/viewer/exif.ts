// Métadonnées EXIF des photos du lecteur : position GPS lue dans la photo du capteur (même lecture que l'ancienne page AR à tours de phrases),
// puis écrite, avec la date de prise de vue, dans le fichier JPEG final (un canevas n'en garde aucune). Elle reste
// dans le fichier du visiteur : rien n'est envoyé.

/** Position : latitude, longitude en degrés. */
export interface Gps {
  lat: number;
  lng: number;
}

const BYTE = 1;
const ASCII = 2;
const LONG = 4;
const RATIONAL = 5;
const TAG_EXIF = 0x8769;
const TAG_GPS = 0x8825;
const TAG_DATE = 0x9003;

/** Segment APP1 « Exif » d'un JPEG : début du segment, de l'en-tête TIFF, et fin ; null s'il n'y en a pas. */
function exifTiff(buf: Uint8Array): { seg: number; start: number; end: number } | null {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let pos = 2;
  while (pos + 4 <= buf.length && buf[pos] === 0xff) {
    const marker = buf[pos + 1] ?? 0;
    const len = ((buf[pos + 2] ?? 0) << 8) | (buf[pos + 3] ?? 0);
    // Début de l'image (SOS) : plus de métadonnées après.
    if (marker === 0xda || len < 2) return null;
    const isExif = marker === 0xe1 && buf[pos + 4] === 0x45 && buf[pos + 5] === 0x78 && buf[pos + 6] === 0x69 && buf[pos + 7] === 0x66;
    if (isExif) return { seg: pos, start: pos + 10, end: Math.min(pos + 2 + len, buf.length) };
    pos += 2 + len;
  }
  return null;
}

/** Position GPS d'une photo JPEG (EXIF) ; null si elle n'en a pas ou si le fichier est illisible. */
export function readExifGps(buf: Uint8Array): Gps | null {
  const seg = exifTiff(buf);
  if (!seg) return null;
  try {
    const v = new DataView(buf.buffer, buf.byteOffset + seg.start, seg.end - seg.start);
    const le = v.getUint16(0) === 0x4949;
    const u16 = (o: number) => v.getUint16(o, le);
    const u32 = (o: number) => v.getUint32(o, le);
    const ifd0 = u32(4);
    let gpsAt = -1;
    for (let i = 0, n = u16(ifd0); i < n; i++) if (u16(ifd0 + 2 + i * 12) === TAG_GPS) gpsAt = u32(ifd0 + 2 + i * 12 + 8);
    if (gpsAt < 0) return null;
    const rat = (o: number) => {
      const d = u32(o + 4);
      return d ? u32(o) / d : 0;
    };
    const dms = (o: number) => rat(o) + rat(o + 8) / 60 + rat(o + 16) / 3600;
    let latRef = "N";
    let lngRef = "E";
    let lat: number | null = null;
    let lng: number | null = null;
    for (let i = 0, n = u16(gpsAt); i < n; i++) {
      const e = gpsAt + 2 + i * 12;
      const tag = u16(e);
      if (tag === 1) latRef = String.fromCharCode(v.getUint8(e + 8));
      else if (tag === 2) lat = dms(u32(e + 8));
      else if (tag === 3) lngRef = String.fromCharCode(v.getUint8(e + 8));
      else if (tag === 4) lng = dms(u32(e + 8));
    }
    if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    // 0, 0 : position vide écrite par certains téléphones.
    if (lat === 0 && lng === 0) return null;
    return { lat: latRef === "S" ? -lat : lat, lng: lngRef === "W" ? -lng : lng };
  } catch {
    return null;
  }
}

/** Entrée d'un répertoire EXIF : étiquette, type, nombre de valeurs, et leurs octets. */
interface Entry {
  tag: number;
  type: number;
  count: number;
  data: Uint8Array;
}

function be32(...values: number[]): Uint8Array {
  const out = new Uint8Array(values.length * 4);
  const v = new DataView(out.buffer);
  values.forEach((x, i) => v.setUint32(i * 4, x));
  return out;
}

function ascii(text: string): Uint8Array {
  const out = new Uint8Array(text.length + 1);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) & 0x7f;
  return out;
}

/** Degrés, minutes, secondes (au dix-millième de seconde), en trois fractions EXIF. */
function dmsRational(deg: number): Uint8Array {
  const a = Math.abs(deg);
  const d = Math.floor(a);
  const m = Math.floor((a - d) * 60);
  const s = Math.round(((a - d) * 60 - m) * 60 * 10_000);
  return be32(d, 1, m, 1, s, 10_000);
}

const pad = (n: number) => String(n).padStart(2, "0");
/** Date EXIF (heure locale du téléphone) : « AAAA:MM:JJ HH:MM:SS ». */
export function exifDate(d: Date): string {
  return `${d.getFullYear()}:${pad(d.getMonth() + 1)}:${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const ifdSize = (entries: Entry[]) => 2 + entries.length * 12 + 4 + entries.reduce((s, e) => s + (e.data.length > 4 ? e.data.length + (e.data.length % 2) : 0), 0);

/** Écrit un répertoire à `at` (grand-boutiste), ses valeurs longues juste après. */
function writeIfd(out: Uint8Array, at: number, entries: Entry[]): void {
  const v = new DataView(out.buffer);
  v.setUint16(at, entries.length);
  let data = at + 2 + entries.length * 12 + 4;
  entries.forEach((e, i) => {
    const o = at + 2 + i * 12;
    v.setUint16(o, e.tag);
    v.setUint16(o + 2, e.type);
    v.setUint32(o + 4, e.count);
    if (e.data.length <= 4) out.set(e.data, o + 8);
    else {
      v.setUint32(o + 8, data);
      out.set(e.data, data);
      data += e.data.length + (e.data.length % 2);
    }
  });
  v.setUint32(at + 2 + entries.length * 12, 0);
}

/** En-tête TIFF des métadonnées : date de prise de vue, et position si elle est connue. */
function buildTiff(date: Date, gps: Gps | null): Uint8Array {
  const exif: Entry[] = [{ tag: TAG_DATE, type: ASCII, count: 20, data: ascii(exifDate(date)) }];
  const gpsEntries: Entry[] = gps
    ? [
        { tag: 0, type: BYTE, count: 4, data: Uint8Array.of(2, 2, 0, 0) },
        { tag: 1, type: ASCII, count: 2, data: ascii(gps.lat < 0 ? "S" : "N") },
        { tag: 2, type: RATIONAL, count: 3, data: dmsRational(gps.lat) },
        { tag: 3, type: ASCII, count: 2, data: ascii(gps.lng < 0 ? "W" : "E") },
        { tag: 4, type: RATIONAL, count: 3, data: dmsRational(gps.lng) },
      ]
    : [];
  // Les pointeurs ne changent pas la taille des répertoires : on place tout, puis on écrit.
  const ifd0: Entry[] = [{ tag: TAG_EXIF, type: LONG, count: 1, data: be32(0) }];
  if (gps) ifd0.push({ tag: TAG_GPS, type: LONG, count: 1, data: be32(0) });
  const at0 = 8;
  const atExif = at0 + ifdSize(ifd0);
  const atGps = atExif + ifdSize(exif);
  const size = atGps + (gps ? ifdSize(gpsEntries) : 0);
  const [exifPtr, gpsPtr] = ifd0;
  if (exifPtr) exifPtr.data = be32(atExif);
  if (gpsPtr) gpsPtr.data = be32(atGps);
  const out = new Uint8Array(size);
  out.set([0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, at0]);
  writeIfd(out, at0, ifd0);
  writeIfd(out, atExif, exif);
  if (gps) writeIfd(out, atGps, gpsEntries);
  return out;
}

/**
 * JPEG avec ses métadonnées EXIF : date de prise de vue et position (si connue). Le segment EXIF qu'un navigateur
 * a pu mettre dans le JPEG d'un canevas (Safari : taille et espace de couleur) est remplacé. Le nouveau se place
 * après l'en-tête JFIF s'il y en a un.
 */
export function writeExif(source: Uint8Array<ArrayBuffer>, date: Date, gps: Gps | null): Uint8Array<ArrayBuffer> {
  if (source[0] !== 0xff || source[1] !== 0xd8) return source;
  const old = exifTiff(source);
  let jpeg = source;
  if (old) {
    jpeg = new Uint8Array(source.length - (old.end - old.seg));
    jpeg.set(source.subarray(0, old.seg));
    jpeg.set(source.subarray(old.end), old.seg);
  }
  const tiff = buildTiff(date, gps);
  const len = 2 + 6 + tiff.length;
  const app1 = new Uint8Array(2 + len);
  app1.set([0xff, 0xe1, len >> 8, len & 0xff, 0x45, 0x78, 0x69, 0x66, 0, 0]);
  app1.set(tiff, 10);
  let at = 2;
  if (jpeg[2] === 0xff && jpeg[3] === 0xe0) at = 4 + (((jpeg[4] ?? 0) << 8) | (jpeg[5] ?? 0));
  const out = new Uint8Array(jpeg.length + app1.length);
  out.set(jpeg.subarray(0, at));
  out.set(app1, at);
  out.set(jpeg.subarray(at), at + app1.length);
  return out;
}
