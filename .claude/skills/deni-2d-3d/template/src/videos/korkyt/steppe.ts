// KORKYT painted textures (Canvas2D, HD, seams painted in as dark tints like paint.ts): dry Kyzylorda steppe, river
// sand, desert, stone plateau, snow, felt yurt wall with the kerege lattice, the red carpet with ram-horn border,
// memorial concrete. Muted, warm, nothing lemon or lavender (bridge look rules).
import { ctex, jit } from "./paint";

type G = CanvasRenderingContext2D;
const speck = (g: G, r: () => number, W: number, n: number, cols: string[], s0: number, s1: number, a = 0.5) => {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = a * (0.4 + 0.6 * r()); g.fillStyle = cols[Math.floor(r() * cols.length) % cols.length];
    const s = s0 + (s1 - s0) * r(); g.beginPath(); g.ellipse(r() * W, r() * W, s, s * (0.3 + 0.5 * r()), r() * 3, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
};
const blades = (g: G, r: () => number, W: number, n: number, cols: string[], len: number) => {
  g.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * W, l = len * (0.5 + r()), a = -Math.PI / 2 + (r() - 0.5) * 0.9;
    g.strokeStyle = cols[Math.floor(r() * cols.length) % cols.length]; g.globalAlpha = 0.55 + 0.4 * r(); g.lineWidth = 1.5 + 2 * r();
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  g.globalAlpha = 1;
};
/** dry steppe: olive-ochre with sage tufts and bare sandy patches */
export const steppeHD = () => ctex("steppeHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#b9a868"; g.fillRect(0, 0, 1024, 1024);
  speck(g, r, 1024, 160, ["#a89656", "#c7b67a", "#9e9a5c", "#cdbb84"], 30, 90, 0.35);
  speck(g, r, 1024, 60, ["#d9c79a", "#d2bd8a"], 20, 60, 0.4);
  blades(g, r, 1024, 2600, ["#8f8a4a", "#7f8044", "#a39a5a", "#6f7a3e", "#c2b070"], 16);
});
export const sandHD = (key = "sandHD", base = "#e0c487", tones = ["#d6b878", "#e8cf98", "#cfae6e", "#ead6a6"]) => ctex(key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  speck(g, r, 1024, 220, tones, 20, 80, 0.35);
  g.strokeStyle = "rgba(150,110,60,0.18)"; g.lineWidth = 3;
  for (let i = 0; i < 40; i++) { const y = r() * 1024; g.beginPath(); for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + 10 * Math.sin(x / 70 + i)); g.stroke(); }
  speck(g, r, 1024, 1400, ["#b0905a", "#f2e2bc"], 1, 3, 0.6);
});
export const snowHD = () => ctex("snowHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#eef1f6"; g.fillRect(0, 0, 1024, 1024);
  speck(g, r, 1024, 200, ["#dfe5ef", "#f7f9fc", "#d6dcea"], 30, 110, 0.4);
  speck(g, r, 1024, 300, ["#c9d1e2"], 3, 9, 0.35);
});
export const rockHD = (key = "rockHD", base = "#b08a62") => ctex(key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  speck(g, r, 1024, 260, [jit(r, base, 0.12), jit(r, base, 0.12), "#9a7552", "#c29c72"], 30, 120, 0.45);
  g.strokeStyle = "rgba(60,40,30,0.35)"; g.lineWidth = 3;
  for (let i = 0; i < 70; i++) { let x = r() * 1024, y = r() * 1024; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 90; y += r() * 40; g.lineTo(x, y); } g.stroke(); }
  blades(g, r, 1024, 300, ["#8f8a4a", "#7f8044"], 10);
});
/** felt yurt wall (tuyrlyk): off-white felt, faint lattice shadows of the kerege, dark seams every 1.2 m */
export const feltHD = () => ctex("feltHD", 1024, 512, (g, r) => {
  g.fillStyle = "#e7dfcc"; g.fillRect(0, 0, 1024, 512);
  speck(g, r, 1024, 260, ["#ddd3bd", "#efe8d8", "#d6ccb4"], 20, 70, 0.35);
  g.strokeStyle = "rgba(120,100,80,0.14)"; g.lineWidth = 5;
  for (let x = -512; x < 1536; x += 64) { g.beginPath(); g.moveTo(x, 512); g.lineTo(x + 256, 0); g.stroke(); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 256, 512); g.stroke(); }
  g.fillStyle = "rgba(90,70,60,0.35)"; for (let x = 0; x < 1024; x += 256) g.fillRect(x, 0, 4, 512);
  // basqur band (woven ornament strip) along the top
  g.fillStyle = "#9c3a2e"; g.fillRect(0, 0, 1024, 70);
  g.fillStyle = "#e9c46a"; for (let x = 0; x < 1024; x += 64) { g.beginPath(); g.moveTo(x + 8, 52); g.lineTo(x + 32, 18); g.lineTo(x + 56, 52); g.closePath(); g.fill(); }
  g.fillStyle = "#2e2a3a"; g.fillRect(0, 70, 1024, 8);
});
export const roofFeltHD = () => ctex("roofFeltHD", 1024, 512, (g, r) => {
  g.fillStyle = "#ddd3bd"; g.fillRect(0, 0, 1024, 512);
  speck(g, r, 1024, 220, ["#d3c8b0", "#e6dcc8", "#cbbfa6"], 20, 70, 0.35);
  g.strokeStyle = "rgba(100,80,70,0.3)"; g.lineWidth = 4; for (let x = 0; x < 1024; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  g.strokeStyle = "rgba(156,58,46,0.9)"; g.lineWidth = 10; for (const y of [470, 495]) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
});
/** the carpet (tekemet-style felt rug): red field, ochre ram-horn (qoshqar muiz) motifs, white and dark borders */
export const carpetHD = () => ctex("carpetHD", 1024, 700, (g) => {
  g.fillStyle = "#2e2236"; g.fillRect(0, 0, 1024, 700);
  g.fillStyle = "#f1e6c8"; g.fillRect(22, 22, 980, 656);
  g.fillStyle = "#a8312e"; g.fillRect(44, 44, 936, 612);
  g.strokeStyle = "#e3b44f"; g.lineWidth = 16; g.lineCap = "round";
  const horn = (x: number, y: number, s: number) => {
    g.beginPath(); g.moveTo(x, y + 40 * s); g.lineTo(x, y);
    g.bezierCurveTo(x, y - 40 * s, x - 60 * s, y - 40 * s, x - 60 * s, y); g.bezierCurveTo(x - 60 * s, y + 25 * s, x - 30 * s, y + 25 * s, x - 30 * s, y + 5 * s);
    g.moveTo(x, y); g.bezierCurveTo(x, y - 40 * s, x + 60 * s, y - 40 * s, x + 60 * s, y); g.bezierCurveTo(x + 60 * s, y + 25 * s, x + 30 * s, y + 25 * s, x + 30 * s, y + 5 * s);
    g.stroke();
  };
  for (const [x, y] of [[300, 260], [724, 260], [512, 440], [300, 520], [724, 520], [512, 180]]) horn(x, y, 1.1);
  g.strokeStyle = "#f1e6c8"; g.lineWidth = 8;
  for (let x = 80; x < 960; x += 60) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x + 30, 95); g.lineTo(x + 60, 70); g.stroke(); g.beginPath(); g.moveTo(x, 630); g.lineTo(x + 30, 605); g.lineTo(x + 60, 630); g.stroke(); }
});
/** memorial concrete: warm white, formwork lines, soft weathering */
export const concreteHD = () => ctex("concreteHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#e9e3d6"; g.fillRect(0, 0, 1024, 1024);
  speck(g, r, 1024, 260, ["#ddd6c6", "#f2ede2", "#d4ccba"], 30, 110, 0.35);
  g.fillStyle = "rgba(120,110,95,0.22)"; for (let y = 0; y < 1024; y += 128) g.fillRect(0, y, 1024, 3);
  g.fillStyle = "rgba(110,100,90,0.12)"; for (let i = 0; i < 30; i++) g.fillRect(r() * 1024, r() * 1024, 2 + r() * 3, 60 + r() * 200);
});
export const pavingHD = () => ctex("pavingHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#cdbfa6"; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 128) for (let x = 0; x < 1024; x += 128) {
    g.fillStyle = jit(r, "#d3c6ae", 0.06); g.fillRect(x + 4, y + 4, 120, 120);
  }
  g.fillStyle = "rgba(90,80,70,0.4)"; for (let k = 0; k < 1024; k += 128) { g.fillRect(k, 0, 4, 1024); g.fillRect(0, k, 1024, 4); }
});
/** night campfire glow disc */
export const glowTex = () => ctex("glow", 256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "rgba(255,190,110,0.9)"); gr.addColorStop(0.4, "rgba(255,140,70,0.35)"); gr.addColorStop(1, "rgba(255,120,60,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
});
