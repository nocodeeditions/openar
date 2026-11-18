// Légende du quadrillage du sol, en bas à droite de la vue 3D (en haut sur téléphone).

import { GRID_CELL } from "./viewport.ts";

export function ScaleLegend() {
  const cm = Math.round(GRID_CELL * 100);
  return (
    <div className="scale-legend" role="note" title={`Quadrillage du sol : un carreau = ${cm} cm, un trait clair tous les mètres`}>
      <span className="scale-legend__cell" aria-hidden />
      <span>
        1 carreau = {cm} cm · trait clair = 1 m
      </span>
    </div>
  );
}
