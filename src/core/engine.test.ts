// Tests repris de la version Rust (runtime.rs) : mêmes scénarios, mêmes résultats attendus.
import { describe, expect, it } from "vitest";
import { BehaviorEngine } from "./engine.ts";
import { isFixedView, makeNode, newAction, newId, newProject, newTrigger, parseProject, type Project, type Vec3 } from "./model.ts";

function demo(): { p: Project; cube: number; sphere: number; torus: number } {
  const p = newProject("Mon expérience AR");
  const cube = makeNode(p, { Shape: "Cube" }, "Cube", [-0.35, 0, 0], [235, 180, 52]);
  const sphere = makeNode(p, { Shape: "Sphere" }, "Sphère", [0.05, 0, 0.1], [64, 140, 230]);
  const torus = makeNode(p, { Shape: "Torus" }, "Anneau", [0.42, 0, -0.15], [220, 80, 120]);
  const s = p.scenes[0];
  if (!s) throw new Error("scène");
  s.nodes.push(cube, sphere, torus);
  const spin = newAction("Spin");
  spin.count = 0;
  s.behaviors.push({ id: newId(p), name: "B1", owner: torus.id, enabled: true, trigger: newTrigger("Start"), actions: [spin], repeat: 1 });
  const bounce = newAction("Bounce");
  bounce.duration = 1.2;
  const sc = newAction("Scale");
  sc.back_and_forth = true;
  sc.with_previous = true;
  s.behaviors.push({ id: newId(p), name: "B2", owner: sphere.id, enabled: true, trigger: newTrigger("Tap"), actions: [bounce, sc], repeat: 1 });
  const rot = newAction("Rotate");
  rot.vec = [0, 180, 0];
  s.behaviors.push({ id: newId(p), name: "B3", owner: cube.id, enabled: true, trigger: newTrigger("ProximityEnter"), actions: [rot, newAction("Wait"), newAction("Hide")], repeat: 1 });
  return { p, cube: cube.id, sphere: sphere.id, torus: torus.id };
}

const played: [number, number][] = [];
const host = { playAudio: () => undefined, openUrl: () => undefined, changeScene: () => undefined, playMedia: (id: number, clip: number) => void played.push([id, clip]) };
const FAR: Vec3 = [0, 1, 5];

function engineFor(p: Project): BehaviorEngine {
  const e = new BehaviorEngine(host);
  const s = p.scenes[0];
  if (!s) throw new Error("scène");
  e.reset(s);
  return e;
}

describe("moteur de comportements", () => {
  it("le déclencheur Début fait tourner sans fin", () => {
    const { p, torus } = demo();
    const e = engineFor(p);
    for (let i = 0; i < 30; i++) e.update(0.1, FAR);
    // 3 s d'une rotation linéaire de 2 s = 1,5 tour
    expect(e.live.get(torus)?.node.rot[1]).toBeCloseTo(540, 0);
    expect(e.running).toBe(true);
  });

  it("l'appui fait rebondir puis revenir", () => {
    const { p, sphere } = demo();
    const e = engineFor(p);
    e.update(0, FAR);
    e.tap(sphere);
    e.update(0.2, FAR);
    expect(e.live.get(sphere)?.node.pos[1]).toBeGreaterThan(0.05);
    for (let i = 0; i < 30; i++) e.update(0.1, FAR);
    const n = e.live.get(sphere)?.node;
    expect(Math.abs(n?.pos[1] ?? 1)).toBeLessThan(1e-4);
    expect(n?.scale[0]).toBeCloseTo(1, 4);
  });

  it("la proximité fait pivoter puis masque", () => {
    const { p, cube } = demo();
    const e = engineFor(p);
    e.update(0.1, FAR);
    expect(e.live.get(cube)?.node.visible).toBe(true);
    for (let i = 0; i < 40; i++) e.update(0.1, [-0.35, 0.3, 0.3]);
    const n = e.live.get(cube)?.node;
    expect(n?.rot[1]).toBeCloseTo(180, 3);
    expect(n?.visible).toBe(false);
  });

  it("« Lire l'animation » lance le média de l'objet visé, une seule fois", () => {
    const { p, cube, sphere } = demo();
    const s = p.scenes[0];
    if (!s) throw new Error("scène");
    const play = newAction("PlayAnimation");
    play.subject = sphere;
    play.clip = 2;
    s.behaviors.push({ id: newId(p), name: "B4", owner: cube, enabled: true, trigger: newTrigger("Tap"), actions: [play, newAction("Wait")], repeat: 1 });
    const e = engineFor(p);
    played.length = 0;
    e.update(0, FAR);
    e.tap(cube);
    for (let i = 0; i < 5; i++) e.update(0.1, FAR);
    expect(played).toEqual([[sphere, 2]]);
  });

  it("l'aperçu ne modifie pas le projet", () => {
    const { p, torus } = demo();
    const e = engineFor(p);
    for (let i = 0; i < 10; i++) e.update(0.1, FAR);
    expect(p.scenes[0]?.nodes.find((n) => n.id === torus)?.rot[1]).toBe(0);
  });
});

describe("lecture de project.json", () => {
  it("garde le réglage « Point de vue fixe » d'une scène", () => {
    const p = newProject("Visite");
    const s = p.scenes[0];
    if (!s) throw new Error("scène manquante");
    expect(isFixedView(s)).toBe(false);
    s.fixed_view = true;
    const back = parseProject(JSON.parse(JSON.stringify(p)));
    const b = back.scenes[0];
    expect(b?.fixed_view).toBe(true);
    expect(b ? isFixedView(b) : null).toBe(true);
    if (b) b.anchor = "Image";
    expect(b ? isFixedView(b) : null).toBe(false);
    expect(parseProject({ ...p, scenes: [{ ...s, fixed_view: "oui" }] }).scenes[0]?.fixed_view).toBeUndefined();
  });

  it("ouvre un projet Studio AR (version Rust)", () => {
    const raw = {
      format: "studio-ar/1",
      name: "Ancien",
      next_id: 3,
      assets: [{ id: 2, name: "robot", file: "robot.glb", kind: "Model" }],
      scenes: [{ id: 1, name: "Scène 1", anchor: "Vertical", nodes: [{ id: 9, name: "Robot", kind: { Model: { asset: 2 } }, pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1], color: [255, 255, 255], visible: true }], behaviors: [] }],
      publish: { base_url: "https://exemple.fr/ar/", ftp_host: "ftp.exemple.fr", ftp_port: 21, ftp_user: "x", ftp_dir: "/" },
    };
    const p = parseProject(raw);
    expect(p.format).toBe("ar/1");
    expect(p.scenes[0]?.anchor).toBe("Vertical");
    expect(p.scenes[0]?.nodes[0]?.cast_shadows).toBe(true);
    expect(p.next_id).toBe(10);
    expect(p.publish).toEqual({ base_url: "https://exemple.fr/ar/" });
    expect(p.scenes[0]?.nodes[0]?.media).toEqual({ autoplay: true, loop: true, sound: false });
    expect(p.author).toBeUndefined();
  });

  it("garde l'auteur du projet, nettoyé", () => {
    const p = parseProject({ format: "ar/1", name: "Avec auteur", author: "  Léa   Martin ", scenes: [{ id: 1, name: "S", nodes: [], behaviors: [] }] });
    expect(p.author).toBe("Léa Martin");
    expect(newProject("Nouveau", "Horizontal", "  ").author).toBeUndefined();
    expect(newProject("Nouveau", "Horizontal", "Rudy").author).toBe("Rudy");
  });

  it("garde le thème de l'éditeur qui a créé le projet, même absent de cet éditeur", () => {
    const scenes = [{ id: 1, name: "S", nodes: [], behaviors: [] }];
    expect(parseProject({ format: "ar/1", name: "Thème", template: "mon-theme", scenes }).template).toBe("mon-theme");
    expect(parseProject({ format: "ar/1", name: "Refusé", template: "../x", scenes }).template).toBeUndefined();
    expect(parseProject({ format: "ar/1", name: "Refusé", template: "Majuscules", scenes }).template).toBeUndefined();
    expect(parseProject({ format: "ar/1", name: "Ancien", scenes }).template).toBeUndefined();
  });

  it("garde les données JSON des plugins de publication, rien d'autre", () => {
    const scenes = [{ id: 1, name: "S", nodes: [], behaviors: [] }];
    const parse = (plugins: unknown) => parseProject({ format: "ar/1", name: "P", scenes, publish: { base_url: "", plugins } }).publish.plugins;
    expect(parse({ "fr.exemple.cible": { app: "a1", n: 2, ok: true, list: [1, null] } })).toEqual({ "fr.exemple.cible": { app: "a1", n: 2, ok: true, list: [1, null] } });
    expect(parse({ "../x": { a: 1 } })).toBeUndefined();
    expect(parse({ "fr.exemple.cible": Number.NaN })).toBeUndefined();
    expect(parse("texte")).toBeUndefined();
    // Ancien champ d'un plugin rangé hors de « plugins » : ignoré.
    expect(parseProject({ format: "ar/1", name: "P", scenes, publish: { base_url: "", autre: { a: 1 } } }).publish).toEqual({ base_url: "" });
  });

  it("garde les vidéos, leur version iPhone et les suites d'images", () => {
    const raw = {
      format: "ar/1",
      name: "Médias",
      next_id: 5,
      assets: [
        { id: 2, name: "danse", file: "danse.webm", alt: "danse.mov", kind: "Video" },
        { id: 3, name: "feu", file: "feu.sheet.png", kind: "Sequence", sheet: { cols: 4, rows: 2, frames: 7, delays: [50, 60], width: 320, height: 240 } },
      ],
      scenes: [{ id: 1, name: "S", anchor: "Horizontal", nodes: [{ id: 4, name: "Danse", kind: { Video: { asset: 2 } }, pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1], color: [255, 255, 255], visible: true, media: { autoplay: false, loop: true, sound: true } }], behaviors: [] }],
    };
    const p = parseProject(raw);
    expect(p.assets[0]?.alt).toBe("danse.mov");
    expect(p.assets[1]?.sheet?.delays).toEqual([50, 60, 100, 100, 100, 100, 100]);
    expect(p.scenes[0]?.nodes[0]?.kind).toEqual({ Video: { asset: 2 } });
    expect(p.scenes[0]?.nodes[0]?.media.sound).toBe(true);
  });

  it("remplace l'ancienne action « Prendre une photo » par une attente nulle", () => {
    const p = parseProject({
      format: "ar/1",
      name: "Photo",
      scenes: [{ id: 1, nodes: [], behaviors: [{ id: 2, owner: 3, trigger: { kind: "Tap" }, actions: [{ kind: "TakePhoto", duration: 1 }, { kind: "Hide" }] }] }],
    });
    expect(p.scenes[0]?.behaviors[0]?.actions.map((a) => [a.kind, a.duration])).toEqual([
      ["Wait", 0],
      ["Hide", 0.5],
    ]);
  });

  it("refuse un fichier qui n'est pas un projet", () => {
    expect(() => parseProject({ format: "autre" })).toThrow();
    expect(() => parseProject([])).toThrow();
  });
});
