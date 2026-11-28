import { describe, expect, it } from "vitest";
import { exifDate, readExifGps, writeExif } from "./exif.ts";

/** Petit JPEG factice : début, en-tête JFIF, début de l'image, fin. */
const JPEG = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0xff, 0xd9);
const DATE = new Date(2026, 10, 28, 9, 5, 7);

describe("EXIF des photos", () => {
  it("écrit puis relit la position, dans les quatre quarts du globe", () => {
    for (const gps of [
      { lat: 48.8584, lng: 2.2945 },
      { lat: -33.8568, lng: 151.2153 },
      { lat: 40.6892, lng: -74.0445 },
      { lat: -22.9519, lng: -43.2105 },
    ]) {
      const back = readExifGps(writeExif(JPEG, DATE, gps));
      expect(back?.lat).toBeCloseTo(gps.lat, 6);
      expect(back?.lng).toBeCloseTo(gps.lng, 6);
    }
  });

  it("place le segment après l'en-tête JFIF et garde l'image intacte", () => {
    const out = writeExif(JPEG, DATE, { lat: 1, lng: 2 });
    expect(Array.from(out.subarray(0, 20))).toEqual(Array.from(JPEG.subarray(0, 20)));
    expect([out[20], out[21]]).toEqual([0xff, 0xe1]);
    expect(Array.from(out.subarray(out.length - 8))).toEqual(Array.from(JPEG.subarray(JPEG.length - 8)));
  });

  it("écrit la date sans position, et remplace les métadonnées déjà là (JPEG d'un canevas sur Safari)", () => {
    const out = writeExif(JPEG, DATE, null);
    expect(readExifGps(out)).toBeNull();
    expect(new TextDecoder().decode(out).includes(exifDate(DATE))).toBe(true);
    const again = writeExif(out, DATE, { lat: 1, lng: 2 });
    expect(readExifGps(again)?.lat).toBeCloseTo(1, 6);
    // Un seul segment EXIF.
    expect(new TextDecoder().decode(again).split("Exif\0\0").length).toBe(2);
    expect(Array.from(again.subarray(again.length - 8))).toEqual(Array.from(JPEG.subarray(JPEG.length - 8)));
  });

  it("ignore un fichier qui n'est pas un JPEG ou qui n'a pas de position", () => {
    expect(readExifGps(Uint8Array.of(1, 2, 3))).toBeNull();
    expect(readExifGps(JPEG)).toBeNull();
    expect(exifDate(DATE)).toBe("2026:11:28 09:05:07");
  });
});
