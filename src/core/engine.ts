// Moteur des comportements (déclencheur → actions), sans dépendance au rendu.
// Le même code anime l'aperçu de l'éditeur et le lecteur WebAR exporté.
// Mêmes règles que le prototype Rust (Studio AR), dont les projets restent lisibles.

import { type Action, type Behavior, COUNTED_ACTIONS, type Easing, type Effect, type Scene, type SceneNode, type Vec3 } from "./model.ts";

const DEG = Math.PI / 180;
const XYZ = [0, 1, 2] as const;

export function ease(kind: Easing, t: number): number {
  const x = Math.min(1, Math.max(0, t));
  switch (kind) {
    case "Linear":
      return x;
    case "EaseIn":
      return x * x;
    case "EaseOut":
      return 1 - (1 - x) * (1 - x);
    case "EaseInOut":
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }
}

/** État vivant d'un objet pendant la lecture (copie du nœud + effets d'apparition). */
export interface LiveNode {
  node: SceneNode;
  fxOpacity: number;
  fxScale: number;
}

export interface EngineHost {
  playAudio(assetId: number, volume: number): void;
  openUrl(url: string): void;
  changeScene(sceneId: number): void;
  /** Lance (depuis le début) la vidéo, la suite d'images ou l'animation `clip` du modèle. */
  playMedia(nodeId: number, clip: number): void;
  /** « Prendre une photo » : image de l'écran (caméra et objets), que le visiteur peut garder ou partager. */
  takePhoto(): void;
}

interface Snap {
  pos: Vec3;
  rot: Vec3;
  scale: Vec3;
}

interface Run {
  beh: number;
  loops: number;
  /** Début et fin (exclue) du groupe d'actions en cours. */
  gs: number;
  ge: number;
  t0: number;
  snaps: Snap[];
  fired: boolean[];
}

export class BehaviorEngine {
  readonly live = new Map<number, LiveNode>();
  private scene: Scene | null = null;
  private time = 0;
  private runs: Run[] = [];
  private inside = new Map<number, boolean>();
  private started = false;

  constructor(private readonly host: EngineHost) {}

  /** Repart de l'état enregistré de la scène. */
  reset(scene: Scene): void {
    this.scene = scene;
    this.time = 0;
    this.runs = [];
    this.inside = new Map();
    this.started = false;
    this.live.clear();
    for (const n of scene.nodes) this.live.set(n.id, { node: structuredClone(n), fxOpacity: 1, fxScale: 1 });
  }

  get running(): boolean {
    return this.runs.length > 0;
  }

  tap(nodeId: number): void {
    const sc = this.scene;
    if (!sc) return;
    sc.behaviors.forEach((b, i) => {
      if (b.trigger.kind !== "Tap" || this.trigNode(b) !== nodeId) return;
      const n = this.live.get(nodeId)?.node;
      if (b.trigger.bypass_if_hidden && n && !n.visible) return;
      this.launch(i);
    });
  }

  /** Avance de `dt` secondes ; `eye` = position du visiteur dans le repère de l'ancrage. */
  update(dt: number, eye: Vec3): void {
    const sc = this.scene;
    if (!sc) return;
    if (!this.started) {
      this.started = true;
      sc.behaviors.forEach((b, i) => {
        if (b.trigger.kind === "Start") this.launch(i);
      });
    }
    this.time += dt;
    sc.behaviors.forEach((b, i) => {
      if (b.trigger.kind !== "ProximityEnter" && b.trigger.kind !== "ProximityExit") return;
      const n = this.live.get(this.trigNode(b))?.node;
      if (!n) return;
      if (b.trigger.bypass_if_hidden && !n.visible) return;
      const d = Math.hypot(n.pos[0] - eye[0], n.pos[1] - eye[1], n.pos[2] - eye[2]);
      const now = d < b.trigger.distance;
      const was = this.inside.get(b.id) ?? false;
      this.inside.set(b.id, now);
      const fire = b.trigger.kind === "ProximityEnter" ? now && !was : !now && was;
      if (fire) this.launch(i);
    });
    const runs = this.runs;
    this.runs = [];
    const keep = runs.filter((r) => this.stepRun(r, dt, eye));
    this.runs = keep.concat(this.runs);
  }

  private behavior(i: number): Behavior {
    const b = this.scene?.behaviors[i];
    if (!b) throw new Error(`comportement ${i} introuvable`);
    return b;
  }

  private subject(b: Behavior, a: Action): number {
    return a.subject === 0 ? b.owner : a.subject;
  }

  private trigNode(b: Behavior): number {
    return b.trigger.target === 0 ? b.owner : b.trigger.target;
  }

  private snap(id: number): Snap {
    const n = this.live.get(id)?.node;
    return n ? { pos: [...n.pos], rot: [...n.rot], scale: [...n.scale] } : { pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1] };
  }

  private startGroup(run: Run, s: number): void {
    const b = this.behavior(run.beh);
    let e = s + 1;
    while (e < b.actions.length && b.actions[e]?.with_previous) e++;
    run.gs = s;
    run.ge = e;
    run.t0 = this.time;
    run.snaps = [];
    run.fired = [];
    for (let i = s; i < e; i++) {
      const a = b.actions[i];
      run.snaps.push(this.snap(a ? this.subject(b, a) : b.owner));
      run.fired.push(false);
    }
  }

  private launch(i: number): void {
    const b = this.behavior(i);
    if (!b.enabled || b.actions.length === 0) return;
    const k = this.runs.findIndex((r) => r.beh === i);
    if (k >= 0) {
      if (!b.trigger.restart) return;
      this.runs.splice(k, 1);
    }
    const run: Run = { beh: i, loops: 0, gs: 0, ge: 0, t0: 0, snaps: [], fired: [] };
    this.startGroup(run, 0);
    this.runs.push(run);
  }

  private stepRun(run: Run, dt: number, eye: Vec3): boolean {
    const b = this.behavior(run.beh);
    let allDone = true;
    for (let i = run.gs; i < run.ge; i++) {
      const k = i - run.gs;
      const a = b.actions[i];
      const s = run.snaps[k];
      if (!a || !s) continue;
      const local = this.time - run.t0 - a.delay;
      if (local < 0) {
        allDone = false;
        continue;
      }
      if (!this.apply(b, a, s, local, dt, eye, run, k)) allDone = false;
    }
    if (!allDone) return true;
    if (run.ge < b.actions.length) {
      this.startGroup(run, run.ge);
      return true;
    }
    run.loops++;
    if (b.repeat === 0 || run.loops < b.repeat) {
      this.startGroup(run, 0);
      return true;
    }
    return false;
  }

  private targetPos(t: number, eye: Vec3): Vec3 {
    if (t === 0) return [...eye];
    const n = this.live.get(t)?.node;
    return n ? [...n.pos] : [...eye];
  }

  /** Applique une action ; renvoie true quand elle est terminée. */
  private apply(b: Behavior, a: Action, s: Snap, local: number, dt: number, eye: Vec3, run: Run, k: number): boolean {
    const o = this.live.get(this.subject(b, a));
    if (!o) return true;
    const n = o.node;
    const counted = COUNTED_ACTIONS.has(a.kind);
    const dur = Math.max(a.duration, 0.001);
    const total = counted ? (a.count === 0 ? Infinity : dur * a.count) : dur;
    const done = local >= total;
    const lt = done ? total : local;
    const cyc = done && counted ? Math.max(a.count, 1) - 1 : Math.floor(lt / dur);
    const p = done ? 1 : (lt - cyc * dur) / dur;
    const e = ease(a.easing, p);
    let kk = a.back_and_forth ? (p < 0.5 ? ease(a.easing, 2 * p) : ease(a.easing, 2 - 2 * p)) : cyc + e;
    if (a.back_and_forth && done) kk = 0;

    switch (a.kind) {
      case "Move":
        for (const j of XYZ) n.pos[j] = s.pos[j] + a.vec[j] * 0.01 * kk;
        break;
      case "Rotate":
        for (const j of XYZ) n.rot[j] = s.rot[j] + a.vec[j] * kk;
        break;
      case "Scale": {
        const m = Math.pow(Math.max(a.amount, 0.001), kk);
        for (const j of XYZ) n.scale[j] = Math.max(0.01, s.scale[j] * m);
        break;
      }
      case "Spin": {
        const j = a.axis === "X" ? 0 : a.axis === "Y" ? 1 : 2;
        n.rot[j] = s.rot[j] + 360 * kk * (a.reverse ? -1 : 1);
        break;
      }
      case "Bounce": {
        const h = a.amount * 0.01;
        n.pos[1] = s.pos[1] + (done ? 0 : h * Math.abs(Math.sin(Math.PI * Math.max(a.rebounds, 1) * p)));
        break;
      }
      case "Orbit": {
        const c: Vec3 = a.target === 0 ? [0, s.pos[1], 0] : this.targetPos(a.target, eye);
        const rx = s.pos[0] - c[0];
        const rz = s.pos[2] - c[2];
        const ang = 2 * Math.PI * kk * (a.reverse ? -1 : 1);
        const sn = Math.sin(ang);
        const cs = Math.cos(ang);
        n.pos[0] = c[0] + rx * cs + rz * sn;
        n.pos[2] = c[2] - rx * sn + rz * cs;
        n.pos[1] = s.pos[1];
        break;
      }
      case "Show":
        n.visible = true;
        setFx(o, a.effect, e, done);
        break;
      case "Hide":
        if (done) {
          n.visible = false;
          o.fxOpacity = 1;
          o.fxScale = 1;
        } else setFx(o, a.effect, 1 - e, false);
        break;
      case "Wait":
        break;
      case "MoveTo": {
        let t = this.targetPos(a.target, eye);
        if (a.target === 0) t = [t[0], s.pos[1], t[2]];
        const d: Vec3 = [t[0] - s.pos[0], t[1] - s.pos[1], t[2] - s.pos[2]];
        const len = Math.hypot(...d) || 1;
        const travel = Math.max(0, len - a.amount * 0.01);
        for (const j of XYZ) n.pos[j] = s.pos[j] + (d[j] / len) * travel * e;
        break;
      }
      case "Follow":
        if (!done) {
          let t = this.targetPos(a.target, eye);
          if (a.target === 0) t = [t[0], n.pos[1], t[2]];
          const d: Vec3 = [t[0] - n.pos[0], t[1] - n.pos[1], t[2] - n.pos[2]];
          const len = Math.hypot(...d) || 1;
          const want = Math.max(0, len - a.amount * 0.01);
          const f = 1 - Math.exp(-3 * dt);
          for (const j of XYZ) n.pos[j] = n.pos[j] + (d[j] / len) * want * f;
        }
        break;
      case "Aim": {
        const t = this.targetPos(a.target, eye);
        const d: Vec3 = [t[0] - s.pos[0], t[1] - s.pos[1], t[2] - s.pos[2]];
        let dy = Math.atan2(d[0], d[2]) / DEG - s.rot[1];
        while (dy > 180) dy -= 360;
        while (dy < -180) dy += 360;
        n.rot[1] = s.rot[1] + dy * e;
        if (!a.billboard) {
          const pitch = -Math.atan2(d[1], Math.hypot(d[0], d[2])) / DEG;
          n.rot[0] = s.rot[0] + (pitch - s.rot[0]) * e;
        }
        break;
      }
      case "PlayAudio":
        if (!run.fired[k]) {
          run.fired[k] = true;
          this.host.playAudio(a.asset, Math.min(1, Math.max(0, a.amount)));
        }
        return true;
      case "PlayAnimation":
        if (!run.fired[k]) {
          run.fired[k] = true;
          this.host.playMedia(this.subject(b, a), a.clip);
        }
        return true;
      case "OpenUrl":
        if (!run.fired[k]) {
          run.fired[k] = true;
          if (/^https?:\/\/.+/.test(a.url)) this.host.openUrl(a.url);
        }
        return true;
      case "ChangeScene":
        if (!run.fired[k]) {
          run.fired[k] = true;
          this.host.changeScene(a.scene);
        }
        return true;
      case "TakePhoto":
        if (!run.fired[k]) {
          run.fired[k] = true;
          this.host.takePhoto();
        }
        return true;
    }
    return done;
  }
}

function setFx(o: LiveNode, effect: Effect, v: number, done: boolean): void {
  if (done || effect === "None") {
    o.fxOpacity = 1;
    o.fxScale = 1;
    return;
  }
  o.fxOpacity = effect === "Scale" ? 1 : v;
  o.fxScale = effect === "Fade" ? 1 : v;
}
