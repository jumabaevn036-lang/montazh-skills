// The Korkyt world as one three.js scene: sky (stars and moon at night), the Syr Darya with sand banks and reeds,
// the dry steppe, Korkyt's camp (yurts, campfire), the carpet on the water, four "ends of the world" patches far out
// on the map (east sand dunes, west stone plateau, north snow forest, south mountains) each with an open grave and an
// earth mound, and the 1980 memorial (four kobyz-shaped steles with organ pipes). update(id, f, camera) poses
// everything for shot `id` at frame f (pure function of id + f).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, Kit, addVeg } from "./build";
import { ctex, waterNear, waterFar, cloudHD, grassHD, rng } from "./paint";
import { steppeHD, sandHD, snowHD, rockHD, feltHD, roofFeltHD, carpetHD, concreteHD, pavingHD, glowTex } from "./steppe";
import { Pen } from "./toon";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, LFB, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, SU } from "./cast";
import { CAMEL_W, CAMEL_H, SNAKE_W, SNAKE_H } from "./toon";
import { FPS, SHOTS, camAt, V3, ShotDef, WATER_Y, CARPET, YURT, SEAT, LANDS, MEMO, W, smooth, Land, add } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const flameTex = () => ctex("flame", 256, 384, (g) => {
  const p = new Pen(g);
  p.poly([[128, 20], [200, 200], [180, 330], [76, 330], [56, 200]], "#ff9a3c", 10);
  p.poly([[128, 120], [165, 240], [150, 320], [106, 320], [92, 240]], "#ffe08a", 0);
});

// camel / snake card geometry: plane in design units * SU, soles on y = 0
const CAMEL_GEO = (() => { const g = new THREE.PlaneGeometry(CAMEL_W * SU, CAMEL_H * SU); g.translate(0, (1625 - CAMEL_H / 2) * SU, 0); return g; })();
const SNAKE_GEO = (() => { const g = new THREE.PlaneGeometry(SNAKE_W * SU, SNAKE_H * SU); g.translate(0, (268 - SNAKE_H / 2) * SU, 0); return g; })();

type Mats = Record<string, THREE.Material>;
/** horizontal quad facing up at height y covering x0..x1, z0..z1 */
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, y = 0) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
/** sloping bank strip between (z0, y0) and (z1, y1), across x0..x1 */
function slope(x0: number, x1: number, z0: number, y0: number, z1: number, y1: number, u: number, v: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y0, z0, x1, y0, z0, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z1], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  g.computeVertexNormals();
  return g;
}
/** flat disc patch (land ground) slightly above the steppe */
const disc = (r: number, tile: number, y = 0.03) => {
  const g = new THREE.CircleGeometry(r, 64); g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * tile, uv.getY(i) * tile);
  return g;
};
const mtx = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(sx, sy, sz));

/** a yurt: felt wall on the kerege, domed roof to the shangyrak, a painted wooden door facing yaw (0 = -z) */
const yurt = (b: Batch, M: Mats, x: number, z: number, r: number, yaw = 0) => {
  const h = 1.75;
  const wall = new THREE.CylinderGeometry(r, r, h, 36, 1, true); wall.translate(0, h / 2, 0);
  const uv = wall.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.round(r * 2));
  b.add(wall, M.felt, mtx(x, 0, z, 1, 1, 1, yaw));
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) { const s = i / 10; prof.push(new THREE.Vector2(r * 1.03 - (r * 1.03 - 0.5) * s, h + 1.35 * Math.sin((s * Math.PI) / 2) ** 0.8)); }
  const roof = new THREE.LatheGeometry(prof.reverse(), 36);
  b.add(roof, M.roofFelt, mtx(x, 0, z, 1, 1, 1, yaw));
  const ring = new THREE.TorusGeometry(0.5, 0.07, 8, 24); ring.rotateX(Math.PI / 2);
  b.add(ring, M.wood, mtx(x, h + 1.36, z));
  const cap = new THREE.CircleGeometry(0.5, 24); cap.rotateX(-Math.PI / 2);
  b.add(cap, M.dark, mtx(x, h + 1.34, z));
  // door: on the wall at angle yaw toward -z
  const dx = x - Math.sin(yaw) * (r + 0.02), dz = z - Math.cos(yaw) * (r + 0.02);
  b.add(boxGeo(V(-0.48, 0, -0.06), V(0.48, 1.45, 0.06)), M.door, mtx(dx, 0, dz, 1, 1, 1, yaw));
  b.add(boxGeo(V(-0.56, 1.45, -0.07), V(0.56, 1.58, 0.07)), M.wood, mtx(dx, 0, dz, 1, 1, 1, yaw));
};
const doorTex = () => ctex("yurtDoor", 256, 384, (g) => {
  g.fillStyle = "#b5532f"; g.fillRect(0, 0, 256, 384);
  g.strokeStyle = "#e9c46a"; g.lineWidth = 10; g.strokeRect(18, 18, 220, 348);
  g.lineWidth = 8; g.beginPath(); g.moveTo(128, 300); g.lineTo(128, 150);
  g.bezierCurveTo(128, 90, 60, 90, 60, 150); g.moveTo(128, 150); g.bezierCurveTo(128, 90, 196, 90, 196, 150); g.stroke();
  g.fillStyle = "#3a2a22"; g.fillRect(124, 0, 8, 384);
});

/** one kobyz-shaped stele (local: width along x, faces +z/-z, height y): narrow foot, waist, flaring bowl, round crown */
const steleGeo = () => {
  const pts: [number, number][] = [[0.6, 0], [0.34, 3.0], [0.38, 5.6], [0.95, 7.6], [1.75, 9.4], [1.85, 10.6], [1.45, 11.7], [0.7, 12.3], [0, 12.45]];
  const s = new THREE.Shape();
  s.moveTo(-pts[0][0], 0);
  for (const [w, y] of pts) s.lineTo(-w, y);
  for (let i = pts.length - 1; i >= 0; i--) s.lineTo(pts[i][0], pts[i][1]);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -0.65);
  const pos = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + pos.getZ(i)) / 3, pos.getY(i) / 3);
  return g;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = []; private camels: Actor[] = []; private snakes: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private WU: Record<string, THREE.IUniform>;
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite; private stars: THREE.Points;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden" | "night", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private carpet: THREE.Mesh; private fire = new THREE.Group(); private flame: THREE.Mesh; private glow: THREE.Sprite;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit) {
    const R = this.root, M: Mats = {};
    // ---- sky ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    // stars (night): points on the sky dome above 8 deg
    const sr = rng(77), sp: number[] = [];
    for (let i = 0; i < 1400; i++) {
      const az = sr() * Math.PI * 2, el = Math.asin(0.14 + 0.86 * sr());
      sp.push(Math.cos(el) * Math.cos(az) * 1000, Math.sin(el) * 1000, Math.cos(el) * Math.sin(az) * 1000);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: new THREE.Color(1.6, 1.6, 1.8), size: 2.2, sizeAttenuation: false, fog: false, depthWrite: false }));
    this.stars.frustumCulled = false; this.stars.layers.set(NOINK); this.stars.renderOrder = -0.8; R.add(this.stars);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)),
      night: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.night.cloud)) };
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.scale.set(w, w / 2, 1); m.userData.k = i;
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- materials ----
    M.steppe = lam("steppeHD", () => ({ map: steppeHD() }));
    M.sand = lam("bankSand", () => ({ map: sandHD("bankSand", "#d8bd86", ["#cdb078", "#e2c995", "#c4a66c", "#e6d2a4"]) }));
    M.dune = lam("duneSand", () => ({ map: sandHD("duneSand", "#e6c27e", ["#dcb46c", "#eccf94", "#d3a862", "#f0d9a6"]) }));
    M.snow = lam("snowHD", () => ({ map: snowHD() }));
    M.rock = lam("rockHD", () => ({ map: rockHD() }));
    M.mesa = lam("mesaHD", () => ({ map: rockHD("mesaHD", "#b9805a") }));
    M.grass = lam("grassHD", () => ({ map: grassHD() }));
    M.earth = lam("earth", () => ({ color: "#6e4a32" }));
    M.pit = lam("pit", () => ({ color: "#3a2618" }));
    M.felt = lam("feltHD", () => ({ map: feltHD(), side: THREE.DoubleSide }));
    M.roofFelt = lam("roofFeltHD", () => ({ map: roofFeltHD(), side: THREE.DoubleSide }));
    M.wood = lam("yurtWood", () => ({ color: "#8a5a34" }));
    M.door = lam("yurtDoor", () => ({ map: doorTex() }));
    M.dark = lam("smokeHole", () => ({ color: "#3a3040" }));
    M.reed = lam("reed", () => ({ color: "#b59a5a" }));
    M.plume = lam("plume", () => ({ color: "#8a6a4a" }));
    M.mountain = lam("mountain", () => ({ color: "#8c7aa0" }));
    M.peak = lam("peak", () => ({ color: "#f2f0f4" }));
    M.concrete = lam("concreteHD", () => ({ map: concreteHD() }));
    M.paving = lam("pavingHD", () => ({ map: pavingHD() }));
    M.pipe = twoTone(new THREE.MeshPhongMaterial({ color: "#5a5f6a", specular: "#9a9a9a", shininess: 50 }), 0.15);
    M.hole = lam("pipeHole", () => ({ color: "#1c1a22" }));
    M.stone = lam("fireStone", () => ({ color: "#8f8579" }));

    // ---- ground, banks, river ----
    const b = new Batch();
    b.add(quadUp(-2500, 2500, 36, 2500, 625, 616), M.steppe);
    b.add(quadUp(-2500, 2500, -2500, -36, 625, 616), M.steppe);
    b.add(slope(-2500, 2500, 30, WATER_Y - 0.1, 36, 0, 600, 1.5), M.sand);
    b.add(slope(2500, -2500, -30, WATER_Y - 0.1, -36, 0, 600, 1.5), M.sand);
    // reeds (qamys) on both banks in clumps, clear of the camp landing (x -12..14 on the north bank)
    const rr = rng(11), reedG = new THREE.BoxGeometry(0.035, 1, 0.035).translate(0, 0.5, 0), plumeG = new THREE.ConeGeometry(0.07, 0.32, 5).translate(0, 0.16, 0);
    for (let c = 0; c < 150; c++) {
      const side = c % 2 ? 1 : -1, cx = -260 + rr() * 520, cz = side * (30.6 + rr() * 3.2);
      if (side > 0 && cx > -14 && cx < 16) continue;
      if (Math.abs(cx - MEMO[0]) < 30 && side > 0) continue;
      for (let k = 0; k < 14; k++) {
        const x = cx + (rr() - 0.5) * 2.6, z = cz + (rr() - 0.5) * 1.4, h = 1.3 + rr() * 1.1, y = WATER_Y + (Math.abs(z) - 30) / 6 * 0.9;
        b.add(reedG, M.reed, mtx(x, y, z, 1, h, 1, rr() * 3));
        b.add(plumeG, M.plume, mtx(x, y + h, z, 1, 1, 1));
      }
    }
    // camp: yurts (Korkyt's in front), saxaul bushes over the steppe
    yurt(b, M, YURT[0], YURT[2], 3.2);
    for (const [x, z, r, yw] of [[-14, 58, 3.0, 0.3], [20, 62, 2.8, -0.35], [-4, 72, 3.4, 0.1], [32, 50, 2.6, -0.6], [-28, 47, 2.5, 0.5]] as const) yurt(b, M, x, z, r, yw);
    const br = rng(23);
    for (let i = 0; i < 220; i++) {
      const x = -300 + br() * 600, z = 40 + br() * 300;
      if (Math.hypot(x - YURT[0], z - YURT[2]) < 34) continue;
      if (Math.abs(z - 130) < 6 && x > 20 && x < 140) continue; // keep the ride path clear
      if (Math.hypot(x - MEMO[0], z - MEMO[2]) < 26) continue;
      addVeg(b, "bush", x, 0, z, 0.6 + br() * 0.7, i * 13, 1);
    }
    // campfire (lit only at night)
    const FX = SEAT[0] - 1.3, FZ = SEAT[2] - 0.7;
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; b.add(new THREE.DodecahedronGeometry(0.13), M.stone, mtx(FX + Math.cos(a) * 0.45, 0.06, FZ + Math.sin(a) * 0.45)); }
    for (const a of [0.4, 1.6, 2.7]) b.add(boxGeo(V(-0.45, -0.05, -0.05), V(0.45, 0.05, 0.05)), M.wood, mtx(FX, 0.12, FZ, 1, 1, 1, a));

    // ---- the four ends of the world ----
    const land = (name: Land) => LANDS[name];
    const groundOf: Record<Land, THREE.Material> = { east: M.dune, west: M.rock, north: M.snow, south: M.steppe };
    for (const name of Object.keys(LANDS) as Land[]) {
      const L = land(name), r = rng(name.length * 31 + 5);
      b.add(disc(420, 105), groundOf[name], mtx(L[0], 0, L[2]));
      // the grave: dark pit + earth mound behind it (the digger stands behind the mound)
      b.add(quadUp(-1.0, 1.0, 0.45, 1.35, 1, 1, 0.05), M.pit, mtx(L[0], 0, L[2]));
      const mound = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      b.add(mound, M.earth, mtx(L[0] + 0.1, 0, L[2] + 1.75, 1.45, 0.52, 0.55));
      for (let k = 0; k < 7; k++) b.add(new THREE.DodecahedronGeometry(0.12 + r() * 0.08), M.earth, mtx(L[0] - 1.2 + r() * 2.4, 0.06, L[2] + 0.2 + r() * 0.3));
      if (name === "east") for (let k = 0; k < 40; k++) {
        const a = r() * 6.28, d = 14 + r() * 160, s = 6 + r() * 16;
        b.add(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.dune, mtx(L[0] + Math.cos(a) * d, -0.2, L[2] + Math.sin(a) * d + 20, s * 1.6, s * 0.32, s, r() * 3));
      }
      if (name === "west") {
        for (let k = 0; k < 60; k++) { const a = r() * 6.28, d = 6 + r() * 90, s = 0.3 + r() * 1.2; b.add(new THREE.DodecahedronGeometry(1), M.rock, mtx(L[0] + Math.cos(a) * d, s * 0.3, L[2] + Math.sin(a) * d, s, s * 0.7, s, r() * 3)); }
        for (let k = 0; k < 12; k++) { const a = 0.3 + r() * 2.5, d = 140 + r() * 140, w = 30 + r() * 40, h = 16 + r() * 20; b.add(new THREE.DodecahedronGeometry(1, 0), M.mesa, mtx(L[0] + Math.cos(a) * d, 0, L[2] + Math.sin(a) * d, w, h, w * 0.7, r() * 3)); }
      }
      if (name === "north") for (let k = 0; k < 160; k++) {
        const a = r() * 6.28, d = 9 + r() * 140, h = 5 + r() * 6, x = L[0] + Math.cos(a) * d, z = L[2] + Math.sin(a) * d + 10;
        if (Math.hypot(x - L[0] - 0.5, z - L[2]) < 15 || (z < L[2] + 4 && Math.abs(x - L[0]) < 22)) continue; // keep the lens side open
        addVeg(b, "cone", x, 0, z, h, 900 + k, 1);
        const cap = new THREE.ConeGeometry(0.42, 0.9, 7); b.add(cap, M.peak, mtx(x, h * 0.86, z, h / 8, h / 8, h / 8));
      }
      if (name === "south") for (let k = 0; k < 9; k++) {
        const x = L[0] - 420 + k * 105 + r() * 40, z = L[2] + 330 + r() * 120, h = 45 + r() * 45, w = h * (1.1 + r() * 0.5);
        b.add(new THREE.ConeGeometry(w, h, 7), M.mountain, mtx(x, h / 2 - 2, z, 1, 1, 1, r() * 3));
        b.add(new THREE.ConeGeometry(w * 0.3, h * 0.3, 7), M.peak, mtx(x, h - h * 0.15 - 1.5, z, 1, 1, 1, r() * 3));
      }
      if (name === "south") for (let k = 0; k < 40; k++) addVeg(b, "bush", L[0] - 60 + r() * 120, 0, L[2] + 8 + r() * 80, 0.6 + r() * 0.6, 500 + k, 1);
    }

    // ---- the memorial (1980): paved circle, low platform, four kobyz steles back to back, organ pipes at the top ----
    const Mm = MEMO;
    b.add(disc(26, 6, 0.04), M.paving, mtx(Mm[0], 0, Mm[2]));
    const plat = new THREE.CylinderGeometry(6.5, 6.8, 0.45, 48); plat.translate(0, 0.22, 0);
    b.add(plat, M.concrete, mtx(Mm[0], 0, Mm[2]));
    for (let k = 0; k < 3; k++) { const st = new THREE.CylinderGeometry(7.2 + k * 0.6, 7.2 + k * 0.6, 0.16, 48); b.add(st, M.concrete, mtx(Mm[0], 0.08 - k * 0.0, Mm[2], 1, 1 - k * 0.3, 1)); }
    const sg2 = steleGeo();
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2, ox = Math.sin(a) * 1.45, oz = -Math.cos(a) * 1.45;
      b.add(sg2, M.concrete, mtx(Mm[0] + ox, 0.45, Mm[2] + oz, 1, 1, 1, a + Math.PI / 2));
      // the kobyz bowl on both broad faces of the fin (faces point along tn = (cos a, sin a)), with 5 pipe mouths inside
      for (const sd of [-1, 1]) {
        const tx = Math.cos(a) * sd, tz = Math.sin(a) * sd, rot = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(tx, tz));
        const cx = Mm[0] + ox * 1.0 + tx * 0.73, cz = Mm[2] + oz * 1.0 + tz * 0.73, cy = 0.45 + 9.6;
        const bowl = new THREE.CircleGeometry(1, 32); bowl.scale(1.05, 1.35, 1);
        const rim = new THREE.RingGeometry(1, 1.13, 32); rim.scale(1.05, 1.35, 1);
        b.add(bowl, M.hole, new THREE.Matrix4().compose(V(cx, cy, cz), rot, V(1, 1, 1)));
        b.add(rim, M.concrete, new THREE.Matrix4().compose(V(cx + tx * 0.005, cy, cz + tz * 0.005), rot, V(1, 1, 1)));
        for (let j = 0; j < 5; j++) {
          const w = (j - 2) * 0.36, rx = Math.sin(a), rz = -Math.cos(a);
          const pipe = new THREE.CircleGeometry(0.12, 14);
          b.add(pipe, M.pipe, new THREE.Matrix4().compose(V(cx + rx * w + tx * 0.01, cy + 0.15 - Math.abs(j - 2) * 0.12, cz + rz * w + tz * 0.01), rot, V(1, 1, 1)));
        }
      }
    }
    b.build(R);

    // ---- river: its own mesh so the ripples drift ----
    const wNear = waterNear(), wFar = waterFar();
    for (const t of [wNear, wFar]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 16; t.needsUpdate = true; }
    this.WU = {
      wNearC: { value: new THREE.Color() }, wMidC: { value: new THREE.Color() }, wFarC: { value: new THREE.Color() },
      wCrest: { value: new THREE.Color() }, wTrough: { value: new THREE.Color() }, wGlint: { value: new THREE.Color() },
      wShade: { value: new THREE.Vector3(0.5, 0.56, 0.72) }, wNearTex: { value: wNear }, wFarTex: { value: wFar }, wTime: { value: 0 },
    };
    const waterM = new THREE.MeshLambertMaterial({ color: 0xffffff });
    waterM.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.WU);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", WATER_DECL)
        .replace("#include <map_fragment>", WATER_COL)
        .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);");
    };
    waterM.customProgramCacheKey = () => "syrdarya1";
    const wm = new THREE.Mesh(quadUp(-2500, 2500, -30.6, 30.6, 1, 1, WATER_Y), waterM);
    wm.receiveShadow = true;
    R.add(wm);

    // ---- carpet (dynamic: unfolds onto the water in shot 12, bobs on the current) ----
    const cm = lam("carpetHD", () => ({ map: carpetHD() }));
    this.carpet = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.05, 1.85), cm);
    this.carpet.castShadow = true; this.carpet.receiveShadow = true; R.add(this.carpet);
    // campfire flame + glow (night)
    this.flame = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9).translate(0, 0.45, 0), new THREE.MeshBasicMaterial({ map: flameTex(), alphaTest: 0.5, color: new THREE.Color(2.2, 1.6, 1.0) }));
    this.flame.layers.set(NOINK); this.flame.position.set(FX, 0.05, FZ);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.4, 1.0, 0.7) }));
    this.glow.layers.set(NOINK); this.glow.position.set(FX, 0.6, FZ); this.glow.scale.set(5, 5, 1);
    this.fire.add(this.flame, this.glow); R.add(this.fire);
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private pick(list: Actor[], i: number, geo?: THREE.BufferGeometry) { while (list.length <= i) list.push(new Actor(this.root, geo)); return list[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.15; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun / moon, stars, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light !== "day";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      const night = s.light === "night";
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(night ? 1.1 : 1.7)));
      (this.sunDisc.material as THREE.SpriteMaterial).color.copy(night ? new THREE.Color(2.2, 2.3, 2.6) : new THREE.Color(6.0, 4.4, 2.4));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(night ? 9 : 24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(night ? 0.35 : 1.3);
    }
    this.stars.visible = s.light === "night"; this.stars.position.copy(cam.position);
    for (const m of this.clouds) {
      const k = m.userData.k as number, a = (k / 9) * Math.PI * 2 + 0.3, d = 620 + (k % 3) * 60;
      m.position.set(cam.position.x + Math.cos(a) * d, 120 + (k % 4) * 38, cam.position.z + Math.sin(a) * d);
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][k % 4];
      (m.material as THREE.MeshBasicMaterial).opacity = s.light === "night" ? 0.55 : 1;
      (m.material as THREE.MeshBasicMaterial).transparent = true;
    }
    // ---- river ----
    const Wu = this.WU, wc = K.water;
    untone(wc.near, Wu.wNearC.value); untone(wc.mid, Wu.wMidC.value); untone(wc.far, Wu.wFarC.value);
    untone(wc.crest, Wu.wCrest.value); untone(wc.trough, Wu.wTrough.value); untone(wc.glint, Wu.wGlint.value);
    Wu.wShade.value.set(...wc.shade); Wu.wTime.value = t;
    // ---- carpet + fire ----
    const onWater = ["hook", "play", "doze", "bite", "luck", "wait", "drift"].includes(s.scene) || (s.scene === "spread" && t >= W.carpet + 0.2);
    this.carpet.visible = onWater;
    if (onWater) {
      const k = s.scene === "spread" ? smooth((t - (W.carpet + 0.2)) / 1.2) : 1;
      const drift = s.scene === "drift" ? (t - 56.8) * 0.35 : 0;
      this.carpet.scale.set(Math.max(0.02, k), 1, 1);
      this.carpet.position.set(CARPET[0] + 1.35 * (1 - k) - drift, CARPET[1] + 0.02 * Math.sin(t * 1.7), CARPET[2]);
      this.carpet.rotation.set(0.012 * Math.sin(t * 1.3), 0.04 * Math.sin(t * 0.21), 0.015 * Math.sin(t * 1.1 + 1));
    }
    this.fire.visible = s.scene === "dream";
    if (this.fire.visible) {
      this.flame.quaternion.copy(cam.quaternion); this.flame.rotation.set(0, Math.atan2(cam.position.x - this.flame.position.x, cam.position.z - this.flame.position.z), 0);
      const fl = 1 + 0.12 * Math.sin(t * 17) + 0.08 * Math.sin(t * 29);
      this.flame.scale.set(1, fl, 1); this.glow.scale.setScalar(5 * (0.95 + 0.05 * fl));
    }
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const used: Actor[] = [];
    const n = { body: 0, camel: 0, snake: 0 };
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 4 * sc2))) continue;
      const a = p.geo === "camel" ? this.pick(this.camels, n.camel++, CAMEL_GEO) : p.geo === "snake" ? this.pick(this.snakes, n.snake++, SNAKE_GEO) : this.pick(this.actors, n.body++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = n.body; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    for (let i = n.camel; i < this.camels.length; i++) this.camels[i].mesh.visible = false;
    for (let i = n.snake; i < this.snakes.length; i++) this.snakes[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const ef = this.fx(fi++);
      ef.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      ef.use(!!p.soft);
      ef.mesh.visible = true;
      ef.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) ef.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { ef.mesh.quaternion.copy(cam.quaternion); ef.mesh.rotateZ(p.rot ?? 0); }
      ef.mesh.scale.set(p.w, p.h, 1);
      fused.push(ef);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const ef of fused) ef.bind();
    return focus;
  }
}

const WATER_DECL = `#include <common>
varying vec3 vWP;
uniform vec3 wNearC, wMidC, wFarC, wCrest, wTrough, wGlint, wShade;
uniform sampler2D wNearTex, wFarTex;
uniform float wTime;`;
const WATER_COL = `
  vec3 wV = vWP - cameraPosition;
  float wd = length(wV);
  float wDep = asin(clamp(-wV.y / wd, 0.0, 1.0));
  float wf = 1.0 - smoothstep(0.0, 0.42, wDep);
  vec3 wc = mix(mix(wNearC, wMidC, smoothstep(0.0, 0.55, wf)), wFarC, smoothstep(0.55, 1.0, wf));
  vec2 wp = vWP.xz + vec2(0.35 * wTime, 0.0);
  vec4 mk = mix(texture2D(wNearTex, wp / 8.0), texture2D(wFarTex, wp / 40.0 + 0.37), smoothstep(25.0, 90.0, wd));
  wc = mix(wc, wTrough, mk.g * 0.6);
  wc = mix(wc, wCrest, mk.r * 0.7);
  wc = mix(wc, wGlint, mk.b * (0.3 + 0.5 * wf));
  diffuseColor.rgb = wc;`;
export { add };
