// Orbe (disposition « Orb » du mur de phrases) : une sphère de particules déformée par un bruit tourbillonnant (curl
// noise à plusieurs échelles), dont chaque particule prend la couleur du territoire le plus proche. Un territoire par
// catégorie de phrases (wall-layout.ts, orbTerritories), placé sur la sphère selon son rang ; il grandit avec son
// nombre de phrases, sans jamais de limite nette. Formule et réglages d'une sphère de référence de rayon 4,75 (bruit
// façon « Trapcode Form »), ramenés à un rayon de 1 : l'objet est mis à l'échelle par le mur.
// Présence (réglages choisis par Rudy sur une page d'essai, 3 décembre) : une sphère sombre à l'intérieur, effacée avant
// le bord, donne aux particules un fond où briller ; un halo doux de la couleur dominante les entoure ; particules plus
// grosses et plus opaques que la référence, bord renforcé. Particules lumineuses (mélange additif) sur la caméra et sur
// un fond sombre ; couleurs pleines (mélange normal) sur un fond clair, où des particules additives disparaîtraient.

import * as THREE from "three";
import { CAMERA_FEED } from "./model.ts";
import { releaseTexture } from "./release.ts";
import type { OrbTerritory } from "./wall-layout.ts";

/** Rayon de la sphère de référence : ses réglages en distances sont ramenés à un rayon de 1. */
const REFERENCE_RADIUS = 4.75;

/** Réglages de la sphère de référence. */
export const ORB_LOOK = {
  /** Grille de chaque face du cube replié en sphère, à la densité 1. */
  grid: 50,
  fScale: 0.5,
  complexity: 5,
  octMult: 0.5,
  octScale: 1.5,
  displace: 1.5 / REFERENCE_RADIUS,
  contain: 0.05 / REFERENCE_RADIUS,
  feather: 0.025,
  /** Bord renforcé de la référence (multiplié par le réglage « bord » de l'orbe). */
  rimBoost: 0.5,
  /** Opacité des particules de la référence (multipliée par le réglage « opacité » de l'orbe). */
  opacity: 0.5,
  sigmaBase: 1,
  flow: 0.025,
  tilt: 23.4,
  weightScale: 40,
  /**
   * Taille d'une particule à la densité 2,5, en rayons de la sphère : celle de la référence sur un écran de 1 800 pixels de
   * haut (pointSize × tightness, rapportés au rayon affiché).
   */
  size: 0.0023,
  /** Fond clair : opacité des particules multipliée, et teinte de leurs creux (1 : couleur pleine). */
  lightAlpha: 2.5,
  lightShade: 0.5,
  /** Halo de la couleur dominante : diamètre (en rayons de l'orbe). */
  haloSize: 3.3,
} as const;

/** Réglages de présence de l'orbe (ceux du mur, voir WallSettings). */
export interface OrbStyle {
  /** Densité des particules (2,5 : celle de la référence). */
  density: number;
  /** Taille et opacité des particules, bord renforcé : multiples de la référence. */
  size: number;
  alpha: number;
  rim: number;
  /** Sphère sombre intérieure : opacité au centre, rayon (part de l'orbe), part du rayon où elle s'efface. */
  core: number;
  coreRadius: number;
  coreSoft: number;
  /** Opacité du halo (0 : pas de halo). */
  halo: number;
}

/** Densité de la référence (particlesX × density = 125 particules par côté de face). */
const BASE_DENSITY = 2.5;
/** Gris des particules hors de tout territoire. */
const NEUTRAL = 0.85;

/** Particules d'une grille par face d'un cube, repliées en sphère de rayon 1 (pas de pôle où tout converge). */
export function cubeSphereGrid(side: number): Float32Array {
  const faces: ((a: number, b: number) => [number, number, number])[] = [
    (a, b) => [1, b, -a],
    (a, b) => [-1, b, a],
    (a, b) => [a, 1, -b],
    (a, b) => [a, -1, b],
    (a, b) => [a, b, 1],
    (a, b) => [-a, b, -1],
  ];
  const out = new Float32Array(faces.length * side * side * 3);
  let k = 0;
  for (const face of faces) {
    for (let j = 0; j < side; j++) {
      const b = (j / (side - 1)) * 2 - 1;
      for (let i = 0; i < side; i++) {
        const [x, y, z] = face((i / (side - 1)) * 2 - 1, b);
        const len = Math.hypot(x, y, z);
        out[k++] = x / len;
        out[k++] = y / len;
        out[k++] = z / len;
      }
    }
  }
  return out;
}

/** Centres des territoires, répartis régulièrement sur la sphère (spirale de Fibonacci), dans l'ordre des catégories. */
export function orbAnchors(count: number): [number, number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const y = count > 1 ? 1 - (i / (count - 1)) * 2 : 1;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = Math.PI * (3 - Math.sqrt(5)) * i;
    return [Math.cos(theta) * r, y, Math.sin(theta) * r];
  });
}

/**
 * Couleur de chaque particule (0 à 1, telle qu'affichée) : celle du territoire le plus influent à sa place, mêlée de
 * gris selon la force de cette influence. Un territoire s'étend avec son nombre de phrases (saturation exponentielle) ;
 * sans phrase, il n'existe pas.
 */
export function territoryColors(positions: Float32Array, territories: readonly OrbTerritory[], sigmaBase = ORB_LOOK.sigmaBase, weightScale = ORB_LOOK.weightScale): Float32Array {
  const anchors = orbAnchors(territories.length);
  const sigmas = territories.map((t) => sigmaBase * (0.15 + (1 - Math.exp(-t.count / Math.max(weightScale, 0.001))) * 1.6));
  const out = new Float32Array(positions.length);
  for (let v = 0; v + 2 < positions.length; v += 3) {
    const dx = positions[v] ?? 0;
    const dy = positions[v + 1] ?? 0;
    const dz = positions[v + 2] ?? 0;
    let best = 0;
    let color: readonly [number, number, number] | null = null;
    territories.forEach((t, i) => {
      const a = anchors[i];
      const sigma = sigmas[i] ?? 0;
      if (!a || t.count <= 0) return;
      const ang = Math.acos(Math.min(1, Math.max(-1, dx * a[0] + dy * a[1] + dz * a[2])));
      const influence = Math.exp(-(ang * ang) / (2 * sigma * sigma));
      if (influence > best) {
        best = influence;
        color = t.color;
      }
    });
    const t = Math.min(1, Math.max(0, best));
    const c: readonly [number, number, number] = color ?? [0, 0, 0];
    for (let k = 0; k < 3; k++) out[v + k] = NEUTRAL + ((c[k] ?? 0) / 255 - NEUTRAL) * t;
  }
  return out;
}

const VERTEX = /* glsl */ `
  uniform vec3 uNoiseOffset;
  uniform float uFScale;
  uniform int uComplexity;
  uniform float uOctMult;
  uniform float uOctScale;
  uniform float uDisplace;
  uniform float uContain;
  uniform float uFeather;
  uniform float uRimBoost;
  uniform float uSize;
  attribute vec3 aColor;
  varying float vN;
  varying vec3 vColor;

  // Simplex noise 3D (Ashima Arts / Ian McEwan, MIT).
  vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
  vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
  float snoise(vec3 v){
    const vec2 C=vec2(1.0/6.0,1.0/3.0);
    const vec4 D=vec4(0.0,0.5,1.0,2.0);
    vec3 i=floor(v+dot(v,C.yyy));
    vec3 x0=v-i+dot(i,C.xxx);
    vec3 g=step(x0.yzx,x0.xyz);
    vec3 l=1.0-g;
    vec3 i1=min(g.xyz,l.zxy);
    vec3 i2=max(g.xyz,l.zxy);
    vec3 x1=x0-i1+C.xxx;
    vec3 x2=x0-i2+C.yyy;
    vec3 x3=x0-D.yyy;
    i=mod289(i);
    vec4 p=permute(permute(permute(
      i.z+vec4(0.0,i1.z,i2.z,1.0))
      +i.y+vec4(0.0,i1.y,i2.y,1.0))
      +i.x+vec4(0.0,i1.x,i2.x,1.0));
    float n_=0.142857142857;
    vec3 ns=n_*D.wyz-D.xzx;
    vec4 j=p-49.0*floor(p*ns.z*ns.z);
    vec4 x_=floor(j*ns.z);
    vec4 y_=floor(j-7.0*x_);
    vec4 x=x_*ns.x+ns.yyyy;
    vec4 y=y_*ns.x+ns.yyyy;
    vec4 h=1.0-abs(x)-abs(y);
    vec4 b0=vec4(x.xy,y.xy);
    vec4 b1=vec4(x.zw,y.zw);
    vec4 s0=floor(b0)*2.0+1.0;
    vec4 s1=floor(b1)*2.0+1.0;
    vec4 sh=-step(h,vec4(0.0));
    vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
    vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
    vec3 p0=vec3(a0.xy,h.x);
    vec3 p1=vec3(a0.zw,h.y);
    vec3 p2=vec3(a1.xy,h.z);
    vec3 p3=vec3(a1.zw,h.w);
    vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
    p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
    vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
    m=m*m;
    return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
  }

  // Curl d'un champ potentiel (Bridson) : des tourbillons, sans divergence.
  vec3 curlNoise(vec3 p) {
    const float e = 0.08;
    vec3 dx = vec3(e, 0.0, 0.0);
    vec3 dy = vec3(0.0, e, 0.0);
    vec3 dz = vec3(0.0, 0.0, e);
    vec3 off1 = vec3(0.0, 0.0, 0.0);
    vec3 off2 = vec3(31.7, 9.2, 4.6);
    vec3 off3 = vec3(2.3, 17.1, 71.4);
    float x1 = snoise(p + dy + off3), x2 = snoise(p - dy + off3);
    float y1 = snoise(p + dz + off1), y2 = snoise(p - dz + off1);
    float z1 = snoise(p + dx + off2), z2 = snoise(p - dx + off2);
    float x1b = snoise(p + dz + off2), x2b = snoise(p - dz + off2);
    float y1b = snoise(p + dx + off3), y2b = snoise(p - dx + off3);
    float z1b = snoise(p + dy + off1), z2b = snoise(p - dy + off1);
    return vec3((x1 - x2) - (x1b - x2b), (y1 - y2) - (y1b - y2b), (z1 - z2) - (z1b - z2b)) / (2.0 * e);
  }

  // Tourbillons de plusieurs tailles superposés.
  vec3 curlFbm(vec3 p) {
    vec3 sum = vec3(0.0);
    float amp = 1.0;
    float total = 0.0;
    vec3 pp = p;
    for (int i = 0; i < 6; i++) {
      if (i >= uComplexity) break;
      sum += amp * curlNoise(pp);
      total += amp;
      pp *= uOctScale;
      amp *= uOctMult;
    }
    return sum / max(total, 0.0001);
  }

  void main() {
    vec3 dir = normalize(position);
    vColor = aColor;
    vec3 curl = curlFbm(dir * uFScale + uNoiseOffset);
    vN = length(curl);
    vec3 displaced = dir + curl * uDisplace;
    // Ce qui dépasse le rayon maximal est ramené doucement.
    float maxR = 1.0 + uContain;
    float rr = length(displaced);
    if (rr > maxR) displaced *= (maxR + (rr - maxR) * uFeather) / rr;
    vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
    // Bord plus dense : les particules vues de biais grossissent.
    vec3 worldPos = (modelMatrix * vec4(displaced, 1.0)).xyz;
    float facing = abs(dot(normalize(displaced), normalize(cameraPosition - worldPos)));
    float rim = pow(1.0 - clamp(facing, 0.0, 1.0), 2.0) * uRimBoost;
    // uSize : diamètre de la particule à l'écran pour une distance de 1 (pixels), d'après sa taille réelle.
    gl_PointSize = uSize * projectionMatrix[1][1] / max(-mv.z, 0.001) * (1.0 + rim * 2.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  // 1 : caméra ou fond clair (mélange normal), particules plus couvrantes et un peu plus sombres ; 0 : lumineuses.
  uniform float uLight;
  uniform float uLightAlpha;
  uniform float uLightShade;
  varying float vN;
  varying vec3 vColor;
  float sCurve(float x) { return x * x * (3.0 - 2.0 * x * 0.6 - x * 0.4); }
  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv) * 2.0;
    float alpha = exp(-d * d * 3.0) * uOpacity;
    float lum = sCurve(clamp(0.55 + 0.5 * vN, 0.0, 1.0));
    vec3 glow = vColor * (0.5 + 1.1 * lum);
    vec3 ink = vColor * mix(uLightShade, 1.0, lum);
    gl_FragColor = vec4(mix(glow, ink, uLight), min(1.0, alpha * mix(1.0, uLightAlpha, uLight)));
  }
`;

const scratch = { size: new THREE.Vector2(), color: new THREE.Color(), scale: new THREE.Vector3(), sphere: new THREE.Sphere(), hit: new THREE.Vector3() };

/** Luminance (couleurs linéaires). */
const luminance = (c: THREE.Color): number => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** Fond clair et opaque derrière la scène (couleur de fond, ou couleur d'effacement) ; caméra, image ou fond sombre : non. */
function lightBackground(renderer: THREE.WebGLRenderer, scene: THREE.Scene): boolean {
  if (scene.userData[CAMERA_FEED] === true) return false;
  const bg = scene.background;
  if (bg instanceof THREE.Color) return luminance(bg) > 0.5;
  if (bg) return false;
  if (renderer.getClearAlpha() < 0.5) return false;
  return luminance(renderer.getClearColor(scratch.color)) > 0.5;
}

const CORE_VERTEX = /* glsl */ `
  varying float vFacing;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vFacing = abs(dot(normalize((modelMatrix * vec4(normal, 0.0)).xyz), normalize(cameraPosition - wp.xyz)));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CORE_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  uniform float uSoft;
  varying float vFacing;
  // Plus dense au centre (face à la caméra), effacée vers le bord : pas de disque net.
  void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, uOpacity * smoothstep(0.0, max(uSoft, 0.001), vFacing)); }
`;

/** Dessine le dégradé du halo : un anneau doux de la couleur `c`, presque transparent au centre. */
function paintHalo(ctx: CanvasRenderingContext2D, c: readonly [number, number, number]): void {
  const n = ctx.canvas.width;
  ctx.clearRect(0, 0, n, n);
  const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  const rgb = `${c[0]},${c[1]},${c[2]}`;
  g.addColorStop(0, `rgba(${rgb},0.08)`);
  g.addColorStop(0.62, `rgba(${rgb},0.6)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, n, n);
}

/** Pas de sélection par cette partie : c'est la sphère des particules qui répond. */
const noRaycast = (): void => undefined;

/**
 * L'orbe, sur une sphère de rayon 1 : halo, sphère sombre et particules ; `object` se place et se met à l'échelle comme
 * un objet.
 */
export class OrbParticles {
  readonly object = new THREE.Group();
  private readonly points: THREE.Points;
  private readonly material: THREE.ShaderMaterial;
  private readonly coreMaterial: THREE.ShaderMaterial;
  private readonly haloMaterial: THREE.SpriteMaterial;
  private readonly haloCtx: CanvasRenderingContext2D | null;
  private readonly size: number;
  private time = 0;
  /** Décalage du bruit, qui avance avec le temps. */
  private readonly noise = new THREE.Vector3();
  private territories: readonly OrbTerritory[] = [];

  constructor(st: OrbStyle) {
    const density = st.density;
    const side = Math.max(4, Math.round(ORB_LOOK.grid * density));
    this.size = (ORB_LOOK.size * st.size * BASE_DENSITY) / Math.max(density, 0.1);
    const positions = cubeSphereGrid(side);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(territoryColors(positions, []), 3));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1 + ORB_LOOK.contain);
    const L = ORB_LOOK;
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uNoiseOffset: { value: this.noise },
        uFScale: { value: L.fScale },
        uComplexity: { value: L.complexity },
        uOctMult: { value: L.octMult },
        uOctScale: { value: L.octScale },
        uDisplace: { value: L.displace },
        uContain: { value: L.contain },
        uFeather: { value: L.feather },
        uRimBoost: { value: L.rimBoost * st.rim },
        uSize: { value: 1 },
        uOpacity: { value: L.opacity * st.alpha },
        uLight: { value: 0 },
        uLightAlpha: { value: L.lightAlpha },
        uLightShade: { value: L.lightShade },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, this.material);
    points.frustumCulled = false;
    points.renderOrder = 1;
    points.rotation.x = THREE.MathUtils.degToRad(L.tilt);
    // Juste avant chaque dessin : taille des particules selon l'écran et l'échelle, mélange selon le fond, fondu des
    // effets d'apparition (opacité du matériau, réglée par la vue de l'objet).
    points.onBeforeRender = (renderer, scene) => {
      const u = this.material.uniforms;
      const scale = points.getWorldScale(scratch.scale);
      const k = Math.max(Math.abs(scale.x), Math.abs(scale.y), Math.abs(scale.z));
      if (u.uSize) u.uSize.value = (this.size * k * renderer.getDrawingBufferSize(scratch.size).y) / 2;
      if (u.uOpacity) u.uOpacity.value = L.opacity * st.alpha * this.material.opacity;
      const light = lightBackground(renderer, scene);
      this.material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
      if (u.uLight) u.uLight.value = light ? 1 : 0;
    };
    // Sélection (éditeur, actions au toucher) : la sphère elle-même, pas chaque particule.
    points.raycast = (raycaster, hits) => {
      const s = scratch.sphere.set(new THREE.Vector3(), 1 + L.contain).applyMatrix4(points.matrixWorld);
      const at = raycaster.ray.intersectSphere(s, scratch.hit);
      if (!at) return;
      const distance = raycaster.ray.origin.distanceTo(at);
      if (distance < raycaster.near || distance > raycaster.far) return;
      hits.push({ distance, point: at.clone(), object: points });
    };
    this.points = points;

    // Sphère sombre intérieure (dessinée avant les particules) : l'opacité du matériau suit les effets d'apparition.
    this.coreMaterial = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: st.core }, uSoft: { value: st.coreSoft } },
      vertexShader: CORE_VERTEX,
      fragmentShader: CORE_FRAGMENT,
      transparent: true,
      depthWrite: false,
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(Math.max(st.coreRadius, 0.01), 48, 32), this.coreMaterial);
    core.raycast = noRaycast;
    core.visible = st.core > 0;
    core.onBeforeRender = () => {
      const u = this.coreMaterial.uniforms.uOpacity;
      if (u) u.value = st.core * this.coreMaterial.opacity;
    };

    // Halo : toujours face à la caméra, de la couleur du territoire qui a le plus de phrases (caché sans phrase).
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    this.haloCtx = canvas.getContext("2d");
    this.haloMaterial = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, opacity: st.halo });
    const halo = new THREE.Sprite(this.haloMaterial);
    halo.scale.set(L.haloSize, L.haloSize, 1);
    halo.renderOrder = -1;
    halo.raycast = noRaycast;
    halo.visible = false;

    this.object.add(halo, core, points);
  }

  /** Nouveaux territoires (couleurs recalculées une fois, jamais à chaque image). */
  setTerritories(territories: readonly OrbTerritory[]): void {
    if (JSON.stringify(territories) === JSON.stringify(this.territories)) return;
    this.territories = territories;
    const top = territories.reduce<OrbTerritory | null>((a, t) => (t.count > (a?.count ?? 0) ? t : a), null);
    const halo = this.object.children.find((o) => o instanceof THREE.Sprite);
    if (halo) halo.visible = top !== null && this.haloMaterial.opacity > 0;
    if (top && this.haloCtx) {
      paintHalo(this.haloCtx, top.color);
      if (this.haloMaterial.map) this.haloMaterial.map.needsUpdate = true;
    }
    const geo = this.points.geometry;
    const pos = geo.getAttribute("position");
    const col = geo.getAttribute("aColor");
    if (!(pos instanceof THREE.BufferAttribute) || !(col instanceof THREE.BufferAttribute) || !(pos.array instanceof Float32Array)) return;
    col.array.set(territoryColors(pos.array, territories));
    col.needsUpdate = true;
  }

  /** Avance le bruit (la déformation circule sur la sphère) et fait tourner l'orbe de `spin` tours par minute. */
  update(dt: number, spin: number): void {
    this.time += dt;
    this.points.rotation.y += ((spin * 2 * Math.PI) / 60) * dt;
    this.noise.set(0, 0, this.time * ORB_LOOK.flow * 3);
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.material.dispose();
    for (const o of this.object.children) if (o instanceof THREE.Mesh && o.geometry instanceof THREE.BufferGeometry) o.geometry.dispose();
    this.coreMaterial.dispose();
    releaseTexture(this.haloMaterial.map);
    this.haloMaterial.dispose();
  }
}
