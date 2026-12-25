// Timeline of the Korkyt short: shots timed to voice/words.json (77.87 s, 2336 f), the camera grammar
// of the bridge short (smootherstep glides 18-40 f, every hold creeps, cuts on big reframes, 7-frame flip kicks).
// One world: the Syr Darya with Korkyt's camp on the north bank, and four "ends of the world" far out on the same map
// (east sand, west stone plateau, north snow forest, south mountains), plus the 1980 memorial downstream.
export const FPS = 30;
export const TOTAL = 2336;
export const D0 = 0; // steppe ground level (build.ts helpers read it)
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- places (metres) ----------------
export const WATER_Y = -0.8;          // river surface; banks slope from z = +-30 (water) to +-36 (steppe)
export const CARPET: V3 = [0, WATER_Y + 0.06, 24];  // the carpet on the water, near the north bank
export const YURT: V3 = [6, 0, 47];   // Korkyt's yurt (door faces -z, the river)
export const SEAT: V3 = [6, 0, 42.2]; // where he sits carving in front of it
export const SHORE: V3 = [2.2, -0.32, 31.2]; // the snake's spot on the bank slope
export const LANDS = { east: [700, 0, 300] as V3, west: [-700, 0, 300] as V3, north: [0, 0, 900] as V3, south: [0, 0, -900] as V3 };
export type Land = keyof typeof LANDS;
export const MEMO: V3 = [260, 0, 150];
export const RIDE_Z = 130; // the camel ride east, across open steppe north of the camp

// ---------------- word times (s) used by the cast ----------------
export const W = {
  korkyt1: 8.72, dream: 10.76, ride: 12.66, ask: 16.56, answer: 17.7, west: 18.46, north: 20.12, south: 21.72, answer4: 23.8,
  realise: 30.14, carpet: 35.54, carpetDown: 36.62, takeKobyz: 37.24, cant: 40.4, day: 41.68, night: 42.66, weeks: 43.56,
  doze: 46.18, silence: 47.44, snake: 49.32, bite: 50.26, luck: 51.14, unluck: 54.02, tune: 57.28, y1980: 58.42, pipes: 63.4,
  bottle: 65.12, hum: 67.22, wind: 68.9, korkyt9: 71.42, now: 73.38, wind2: 76.82,
};

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night";
export type Scene = "hook" | "aerial" | "carve" | "dream" | "ride" | "grave" | "vast" | "realise" | "spread" | "play" | "doze" | "bite"
  | "luck" | "wait" | "drift" | "memo" | "kid" | "pipes" | "end";
export type ShotDef = { id: number; a: number; b: number; light: Light; scene: Scene; land?: Land; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 92, light: "golden", scene: "hook" },
  { id: 2, a: 92, b: 147, light: "day", scene: "aerial", sunAz: 120 },
  { id: 3, a: 147, b: 280, light: "day", scene: "carve" },
  { id: 4, a: 280, b: 364, light: "night", scene: "dream" },
  { id: 5, a: 364, b: 436, light: "day", scene: "ride" },
  { id: 6, a: 436, b: 552, light: "day", scene: "grave", land: "east" },
  { id: 7, a: 552, b: 603, light: "day", scene: "grave", land: "west" },
  { id: 8, a: 603, b: 651, light: "day", scene: "grave", land: "north" },
  { id: 9, a: 651, b: 734, light: "day", scene: "grave", land: "south" },
  { id: 10, a: 734, b: 875, light: "golden", scene: "vast", land: "south", sunAz: -40, sunEl: 9 },
  { id: 11, a: 875, b: 979, light: "golden", scene: "realise" },
  { id: 12, a: 979, b: 1117, light: "golden", scene: "spread" },
  { id: 13, a: 1117, b: 1244, light: "golden", scene: "play" },
  { id: 14, a: 1244, b: 1279, light: "day", scene: "play" },
  { id: 15, a: 1279, b: 1307, light: "night", scene: "play" },
  { id: 16, a: 1307, b: 1364, light: "day", scene: "play" },
  { id: 17, a: 1364, b: 1447, light: "night", scene: "doze" },
  { id: 18, a: 1447, b: 1534, light: "night", scene: "bite" },
  { id: 19, a: 1534, b: 1620, light: "golden", scene: "luck" },
  { id: 20, a: 1620, b: 1704, light: "golden", scene: "wait" },
  { id: 21, a: 1704, b: 1752, light: "golden", scene: "drift" },
  { id: 22, a: 1752, b: 1953, light: "day", scene: "memo" },
  { id: 23, a: 1953, b: 2037, light: "day", scene: "kid" },
  { id: 24, a: 2037, b: 2142, light: "day", scene: "pipes" },
  { id: 25, a: 2142, b: TOTAL, light: "golden", scene: "end", sunAz: 20, sunEl: 8 },
];
/** crossfades (frames) at place/time changes; white 4-frame flashes after the hook and on the bite */
export const XFADE: Record<number, number> = { 3: 8, 4: 8, 5: 8, 10: 8, 11: 8, 14: 8, 15: 8, 16: 8, 19: 8, 21: 8, 22: 8, 25: 8 };
export const FLASH_AT = 92;
export const FLASHES = [92, 1508];

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** camel position on the ride east (shot 5): pacing at ~4.2 m/s */
export const rideX = (t: number) => 40 + 4.2 * (t - 12.1);
/** where the camel stands at a grave: left of the pit, facing the digger */
export const GRAVE_CAMEL: V3 = [-1.7, 0, 7.2];
export const DIGGER: V3 = [0.55, 0, 2.15]; // behind the earth mound
const C = CARPET, Y = SEAT;
const S1a = (f: number) => dolly([2.7, WATER_Y + 0.75, 17.2], [0.35, WATER_Y + 0.75, 23.4], pushK(f, 0, 0.0028), { fov: 40, roll: -0.03 });
const S1b = (f: number) => dolly([1.9, WATER_Y + 0.55, 19.6], [1.0, WATER_Y + 0.55, 22.9], pushK(f, 46, 0.004), { fov: 36, roll: 0.04 });
const S2a = (f: number) => zoom([-34, 22, -20], [6, 3, 52], 46, pushK(f, 88, 0.0022));
const S3a = (f: number) => dolly(add(Y, [1.4, 1.05, -4.6]), add(Y, [0, 0.72, 0]), pushK(f, 143, 0.0022), { fov: 40 });
const S3b = (f: number) => dolly(add(Y, [0.8, 0.95, -2.6]), add(Y, [0, 0.78, 0]), pushK(f, 258, 0.002, 0.006, 22), { fov: 38, roll: 0.03 });
const S4a = (f: number) => dolly(add(Y, [2.6, 1.9, -3.6]), add(Y, [0, 1.05, 0]), pushK(f, 276, 0.0025), { fov: 42, roll: -0.04 });
const S4b = (f: number) => dolly(add(Y, [1.0, 1.55, -3.9]), add(Y, [-0.2, 1.55, 0]), pushK(f, 318, 0.002, 0.007, 30), { fov: 42, roll: 0.04 });
const S5a = (f: number) => { const x = rideX(T(f)); return { pos: [x + 3.2, 2.0, RIDE_Z - 12] as V3, look: [x + 1.2, 1.9, RIDE_Z] as V3, fov: 42 }; };
const grave = (land: Land) => {
  const L = LANDS[land];
  return {
    wide: (f0: number) => (f: number) => dolly(add(L, [1.9, 1.55, -6.4]), add(L, [-0.45, 1.75, 3.6]), pushK(f, f0, 0.0022), { fov: 44 }),
    cu: (f0: number, roll = 0.04) => (f: number) => dolly(add(L, [0.95, 1.55, -0.9]), add(L, [DIGGER[0], 1.42, DIGGER[2]]), pushK(f, f0, 0.0022, 0.006, 26), { fov: 38, roll }),
  };
};
const GE = grave("east"), GW = grave("west"), GN = grave("north"), GS = grave("south");
const LS = LANDS.south;
const S10a = (f: number) => {
  const u = glide((f - 734) / 141);
  const a: V3 = add(LS, [1.5, 1.8, -7.5]), b: V3 = add(LS, [26, 34, -64]);
  const la: V3 = add(LS, [-1.5, 1.2, 3.0]), lb: V3 = add(LS, [-4, 6, 150]);
  return { pos: a.map((v, i) => v + (b[i] - v) * u) as V3, look: la.map((v, i) => v + (lb[i] - v) * u) as V3, fov: 42 + 8 * u, roll: 0 };
};
const S11a = (f: number) => dolly([0.85, 1.48, 34.0], [0, 1.4, 37.0], pushK(f, 871, 0.0022, 0.006, 30), { fov: 38 });
const S12a = (f: number) => dolly([7.5, 1.6, 17.5], [0.5, -0.1, 27.5], pushK(f, 975, 0.0018), { fov: 42 });
const S12b = (f: number) => dolly([4.2, 0.6, 18.8], [0.3, WATER_Y + 0.4, 24.6], pushK(f, 1080, 0.0025), { fov: 40, roll: 0.03 });
const orbit = (f0: number, f1: number, a0: number, a1: number, r: number, h: number) => (f: number): Shot => {
  const u = clamp01((f - f0) / (f1 - f0)), a = a0 + (a1 - a0) * u;
  return { pos: [C[0] + r * Math.sin(a), WATER_Y + h, C[2] - r * Math.cos(a)], look: [C[0] + 0.6, WATER_Y + 0.55, C[2] + 1.4], fov: 42 };
};
const S13a = orbit(1113, 1244, -0.55, -0.15, 7.2, 1.3);
const S14a = (f: number) => dolly([3.6, WATER_Y + 1.1, C[2] - 5.4], [0.2, WATER_Y + 0.7, C[2] + 0.4], pushK(f, 1240, 0.0016), { fov: 42 });
const S17a = (f: number) => dolly([0.95, WATER_Y + 1.05, C[2] - 2.3], [0, WATER_Y + 0.85, C[2]], pushK(f, 1360, 0.0028, 0.006, 30), { fov: 36, roll: -0.03 });
const S18a = (f: number) => dolly([2.2, WATER_Y + 0.35, C[2] - 3.4], [0.5, WATER_Y + 0.45, C[2] - 0.6], pushK(f, 1443, 0.0025), { fov: 38, roll: 0.03 });
const S18b = (f: number) => dolly([1.2, WATER_Y + 0.75, C[2] - 2.2], [0.1, WATER_Y + 0.75, C[2]], pushK(f, 1508, 0.004), { fov: 36, roll: -0.05 });
const S19a = (f: number) => zoom([9, 3.2, C[2] - 9], [0, WATER_Y + 0.6, C[2] + 1], 40, pushK(f, 1530, 0.0018));
const S20a = (f: number) => dolly(add(SHORE, [1.7, 0.55, -2.6]), add(SHORE, [0, 0.25, 0]), pushK(f, 1616, 0.0022, 0.005, 30), { fov: 38, roll: 0.04 });
const S21a = (f: number) => dolly([1.4, WATER_Y + 1.1, C[2] - 2.6], [0, WATER_Y + 0.15, C[2] + 0.1], pushK(f, 1700, 0.003), { fov: 38 });
const M = MEMO;
const S22a = (f: number) => {
  const u = clamp01((f - 1748) / 150), a = -0.9 + 0.75 * u;
  return { pos: [M[0] + 34 * Math.sin(a), 14 - 6 * u, M[2] - 34 * Math.cos(a)] as V3, look: add(M, [0, 6.5, 0]), fov: 44 };
};
const S22b = (f: number) => zoom(add(M, [-9.5, 2.2, -5.5]), add(M, [-0.7, 10.0, -1.45]), 34, pushK(f, 1900, 0.003, 0.006, 28), { roll: 0.03 });
const S23a = (f: number) => dolly(add(M, [3.0, 1.3, -14.8]), add(M, [1.8, 0.95, -11.2]), pushK(f, 1949, 0.0022, 0.006, 30), { fov: 40 });
const S24a = (f: number) => zoom(add(M, [-11, 4.0, -9]), add(M, [-1.2, 9.8, -1.45]), 36, pushK(f, 2033, 0.0025, 0.006, 30), { roll: -0.035 });
const S25a = (f: number) => {
  const u = glide((f - 2200) / 136);
  const a: V3 = add(M, [10, 1.2, -16]), b: V3 = add(M, [70, 34, -80]);
  return { pos: a.map((v, i) => v + (b[i] - v) * u) as V3, look: add(M, [0, 6 - 2 * u, 0]), fov: 40 + 6 * u, roll: 0 };
};
const S25pre = (f: number) => dolly(add(M, [10, 1.2, -16]), add(M, [0, 6, 0]), pushK(f, 2138, 0.002), { fov: 40 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 46, dur: 34, s: S1b }],
  2: [{ f: 88, s: S2a }],
  3: [{ f: 143, s: S3a }, { f: 250, dur: 26, s: S3b }],
  4: [{ f: 276, s: S4a }, { f: 318, cut: true, s: S4b }],
  5: [{ f: 360, s: S5a }],
  6: [{ f: 432, s: GE.wide(432) }, { f: 528, cut: true, s: GE.cu(528) }],
  7: [{ f: 548, s: GW.wide(548) }],
  8: [{ f: 599, s: GN.wide(599) }],
  9: [{ f: 647, s: GS.wide(647) }, { f: 712, cut: true, s: GS.cu(712, -0.04) }],
  10: [{ f: 730, s: S10a }],
  11: [{ f: 871, s: S11a }],
  12: [{ f: 975, s: S12a }, { f: 1080, cut: true, s: S12b }],
  13: [{ f: 1113, s: S13a }],
  14: [{ f: 1240, s: S14a }],
  15: [{ f: 1240, s: S14a }],
  16: [{ f: 1240, s: S14a }],
  17: [{ f: 1360, s: S17a }, { f: 1418, dur: 30, s: rolled(S17a, 0.04) }],
  18: [{ f: 1443, s: S18a }, { f: 1508, cut: true, s: S18b }],
  19: [{ f: 1530, s: S19a }],
  20: [{ f: 1616, s: S20a }],
  21: [{ f: 1700, s: S21a }],
  22: [{ f: 1748, s: S22a }, { f: 1900, cut: true, s: S22b }],
  23: [{ f: 1949, s: S23a }],
  24: [{ f: 2033, s: S24a }],
  25: [{ f: 2138, s: S25pre }, { f: 2200, cut: true, s: S25a }],
};

/** impact kicks: the bite, the fourth "Қорқыттың", the snake bouncing off the music */
const KICKS: [number, number][] = [[W.bite, 1.5], [W.answer4, 0.6], [40.84, 0.5]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
const eyesOn = (p: V3, h: number) => (): V3 => [p[0], p[1] + h, p[2]];
export const DOF: Dof[] = [
  { f: 0, cInf: 14, focus: eyesOn([1.0, WATER_Y, 22.7], 0.45) }, // hook: the snake sharp, Korkyt soft behind
  { f: 46, dur: 34, cInf: 15, focus: eyesOn([1.0, WATER_Y, 22.7], 0.45) },
  { f: 92, cInf: 0 }, // aerial
  { f: 147, cInf: 11, focus: eyesOn(SEAT, 0.86) },
  { f: 280, cInf: 10, focus: eyesOn(SEAT, 0.9) },
  { f: 364, cInf: 0 }, // ride
  { f: 436, cInf: 0 },
  { f: 528, cInf: 13, focus: () => add(LANDS.east, [DIGGER[0], 1.45, DIGGER[2]]) },
  { f: 552, cInf: 0 },
  { f: 712, cInf: 13, focus: () => add(LANDS.south, [DIGGER[0], 1.45, DIGGER[2]]) },
  { f: 734, cInf: 0 },
  { f: 875, cInf: 13, focus: () => [0, 1.44, 37.0] },
  { f: 979, cInf: 0 },
  { f: 1080, cInf: 9 },
  { f: 1117, cInf: 6, focus: () => [C[0], WATER_Y + 0.9, C[2]] },
  { f: 1364, cInf: 13, focus: () => [C[0], WATER_Y + 0.92, C[2]] },
  { f: 1447, cInf: 12 },
  { f: 1534, cInf: 0 },
  { f: 1620, cInf: 12, focus: () => add(SHORE, [0, 0.25, 0]) },
  { f: 1704, cInf: 13 },
  { f: 1752, cInf: 0 },
  { f: 1953, cInf: 10, focus: () => add(MEMO, [1.8, 1.0, -11.2]) },
  { f: 2037, cInf: 0 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
