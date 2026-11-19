import { describe, expect, it } from "vitest";
import { bearingDeg, direction, distanceM, formatDistance, isNear, sceneYaw } from "./geo.ts";

const TOUR_EIFFEL: [number, number] = [48.8584, 2.2945];
const ARC_TRIOMPHE: [number, number] = [48.8738, 2.295];

describe("géolocalisation", () => {
  it("mesure la distance entre deux lieux connus", () => {
    // Tour Eiffel → Arc de Triomphe : environ 1,71 km plein nord.
    expect(distanceM(TOUR_EIFFEL, ARC_TRIOMPHE)).toBeGreaterThan(1690);
    expect(distanceM(TOUR_EIFFEL, ARC_TRIOMPHE)).toBeLessThan(1730);
    expect(distanceM(TOUR_EIFFEL, TOUR_EIFFEL)).toBe(0);
  });

  it("donne la direction depuis le nord", () => {
    expect(bearingDeg(TOUR_EIFFEL, ARC_TRIOMPHE)).toBeLessThan(2);
    // Retour vers le sud (l'Arc est un peu à l'est de la tour : un peu plus de 180°).
    expect(bearingDeg(ARC_TRIOMPHE, TOUR_EIFFEL)).toBeGreaterThan(178);
    expect(bearingDeg(ARC_TRIOMPHE, TOUR_EIFFEL)).toBeLessThan(183);
    expect(bearingDeg([0, 0], [0, 1])).toBeCloseTo(90, 5);
    expect(bearingDeg([0, 0], [0, -1])).toBeCloseTo(270, 5);
    expect(direction(44).name).toBe("nord-est");
    expect(direction(350).short).toBe("N");
    expect(direction(-90).name).toBe("ouest");
  });

  it("écrit les distances et tient compte de la précision du GPS", () => {
    expect(formatDistance(35.4)).toBe("35 m");
    expect(formatDistance(1234)).toBe("1,2 km");
    expect(formatDistance(23_400)).toBe("23 km");
    expect(isNear(40, 30, 15)).toBe(true);
    expect(isNear(90, 30, 15)).toBe(false);
    expect(isNear(200, 30, 500)).toBe(false); // une précision de 500 m ne compte que pour 50 m
  });

  it("oriente la scène d'après la boussole", () => {
    // Caméra vers -Z (yaw 0) qui regarde le nord : une scène orientée au nord garde sa rotation.
    expect(sceneYaw(0, 0, 0)).toBeCloseTo(0, 6);
    // La caméra regarde l'est : le nord est à sa gauche, soit +90° dans le sens three.js.
    expect(sceneYaw(0, 90, 0)).toBeCloseTo(Math.PI / 2, 6);
    // Caméra au nord, scène orientée à l'est : on la tourne de 90° vers la droite (sens des aiguilles).
    expect(sceneYaw(0, 0, 90)).toBeCloseTo(-Math.PI / 2, 6);
  });
});
