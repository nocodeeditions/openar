// Calculs de l'ancrage « Géolocalisation » : distance et direction entre deux points GPS, nom de la direction, et
// orientation de la scène posée (l'éditeur et le lecteur s'en servent ; aucune règle de comportement ici).

const R = 6_371_000; // rayon moyen de la Terre, en mètres
const RAD = Math.PI / 180;

/** Distance en mètres entre deux points [latitude, longitude] (formule de haversine). */
export function distanceM(a: readonly [number, number], b: readonly [number, number]): number {
  const dLat = (b[0] - a[0]) * RAD;
  const dLng = (b[1] - a[1]) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Direction de `a` vers `b`, en degrés depuis le nord, dans le sens des aiguilles d'une montre (0 à 360). */
export function bearingDeg(a: readonly [number, number], b: readonly [number, number]): number {
  const φ1 = a[0] * RAD;
  const φ2 = b[0] * RAD;
  const dλ = (b[1] - a[1]) * RAD;
  const y = Math.sin(dλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(dλ);
  return norm360(Math.atan2(y, x) / RAD);
}

export const norm360 = (d: number): number => ((d % 360) + 360) % 360;

/** Les huit directions, de 45° en 45° depuis le nord. */
export const DIRECTIONS: readonly { deg: number; name: string; short: string }[] = [
  { deg: 0, name: "nord", short: "N" },
  { deg: 45, name: "nord-est", short: "NE" },
  { deg: 90, name: "est", short: "E" },
  { deg: 135, name: "sud-est", short: "SE" },
  { deg: 180, name: "sud", short: "S" },
  { deg: 225, name: "sud-ouest", short: "SO" },
  { deg: 270, name: "ouest", short: "O" },
  { deg: 315, name: "nord-ouest", short: "NO" },
];

/** La direction la plus proche (« nord-est », « NE »). */
export function direction(deg: number): { deg: number; name: string; short: string } {
  const i = Math.round(norm360(deg) / 45) % 8;
  return DIRECTIONS[i] ?? { deg: 0, name: "nord", short: "N" };
}

/** Distance lisible : « 35 m », « 1,2 km ». */
export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.max(1, Math.round(m))} m`;
  return `${(m / 1000).toFixed(m < 10_000 ? 1 : 0).replace(".", ",")} km`;
}

/**
 * Le visiteur est-il assez près pour voir la scène ? Le GPS d'un téléphone se trompe de 5 à 30 m : on accepte la
 * distance mesurée moins la précision annoncée (plafonnée à 50 m).
 */
export function isNear(distance: number, radius: number, accuracy: number): boolean {
  return distance - Math.min(Math.max(accuracy, 0), 50) <= radius;
}

/**
 * Rotation (autour de la verticale, en radians, sens three.js) à donner à la scène posée pour que son fond (axe -Z,
 * le fond de la vue 3D de l'éditeur) regarde vers `heading` (degrés depuis le nord).
 * `cameraYaw` : rotation de la caméra autour de la verticale (radians, sens three.js, 0 = regarde vers -Z) ;
 * `cameraHeading` : direction où regarde la caméra selon la boussole (degrés depuis le nord).
 */
export function sceneYaw(cameraYaw: number, cameraHeading: number, heading: number): number {
  // three.js tourne dans le sens inverse des aiguilles d'une montre, la boussole dans le sens des aiguilles.
  return cameraYaw + (cameraHeading - heading) * RAD;
}
