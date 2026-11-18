// Types de MindAR 1.2.5 (suivi d'image), fichiers compilés repris de mind-ar/dist (licence MIT, voir LICENSE).
// La bibliothèque n'est pas installée par npm : sa dépendance native `canvas` casse l'installation.
// Seule la partie utilisée par AeroCraft est décrite ici.

export interface MindTargets {
  /** Taille de chaque image repère, en pixels de l'image compilée. */
  dimensions: [number, number][];
}

export type MindUpdate =
  | { type: "updateMatrix"; targetIndex: number; worldMatrix: number[] | null }
  | { type: "processDone" };

export interface ControllerOptions {
  inputWidth: number;
  inputHeight: number;
  onUpdate?: (data: MindUpdate) => void;
  maxTrack?: number;
  filterMinCF?: number | null;
  filterBeta?: number | null;
  warmupTolerance?: number | null;
  missTolerance?: number | null;
}

export class Controller {
  constructor(options: ControllerOptions);
  readonly inputWidth: number;
  readonly inputHeight: number;
  addImageTargets(url: string): Promise<MindTargets>;
  addImageTargetsFromBuffer(buffer: ArrayBuffer): MindTargets;
  dummyRun(input: HTMLVideoElement): void;
  processVideo(input: HTMLVideoElement): void;
  stopProcessVideo(): void;
  /** Matrice de projection WebGL (16 nombres, colonne par colonne). */
  getProjectionMatrix(): number[];
  dispose(): void;
}

/** Images acceptées par la compilation (OffscreenCanvas et ImageBitmap : dans un worker). */
export type CompilerImage = HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas;

export class Compiler {
  compileImageTargets(images: CompilerImage[], progress: (percent: number) => void): Promise<unknown>;
  exportData(): Uint8Array;
  /** Toile où MindAR lit les pixels d'une image (un <canvas> par défaut ; remplacée dans un worker). */
  createProcessCanvas(img: { width: number; height: number }): HTMLCanvasElement | OffscreenCanvas;
}
