/* ───────────────────────────────────────────────────────────────
   samples.js — four procedural plates, drawn from scratch
   All artwork is generated locally so the studio works offline.
   ─────────────────────────────────────────────────────────────── */

import { mulberry32, contourLines } from "./imaging.js";

export const SAMPLES = [
  {
    id: "botanica",
    name: "Botanica",
    jp: "植物",
    tag: "Hatching",
    mode: "edges",
    preset: { bg: "paper", ink: "#211A13", detail: 64, smoothing: 46, minLength: 4 },
    draw: drawBotanica,
  },
  {
    id: "fuji",
    name: "Fuji",
    jp: "富士",
    tag: "Line art",
    mode: "edges",
    preset: { bg: "paper", ink: "#211A13", detail: 55, smoothing: 55, minLength: 4 },
    draw: drawFuji,
  },
  {
    id: "moon",
    name: "Moon",
    jp: "月",
    tag: "Stipple",
    mode: "stipple",
    preset: { bg: "paper", ink: "#211A13", detail: 58, smoothing: 55, minLength: 2 },
    draw: drawMoon,
  },
  {
    id: "terrain",
    name: "Terrain",
    jp: "地形",
    tag: "Contours",
    mode: "contours",
    preset: { bg: "paper", ink: "#211A13", detail: 54, smoothing: 60, minLength: 4 },
    draw: drawTerrain,
  },
];

const fullCache = new Map();
const thumbCache = new Map();
const SIZE = 1200;

export function getSampleCanvas(id) {
  if (fullCache.has(id)) return fullCache.get(id);
  const def = SAMPLES.find((s) => s.id === id) || SAMPLES[0];
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  def.draw(ctx, SIZE);
  fullCache.set(def.id, canvas);
  return canvas;
}

export function getSampleThumb(id, size = 320) {
  const key = `${id}:${size}`;
  if (thumbCache.has(key)) return thumbCache.get(key);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(getSampleCanvas(id), 0, 0, size, size);
  const url = canvas.toDataURL("image/png");
  thumbCache.set(key, url);
  return url;
}

/* ── Fuji ─────────────────────────────────────────────────────── */

function drawFuji(ctx, S) {
  const ink = "#211a13";
  const rice = "#fbf3e2";
  const TAU = Math.PI * 2;

  const sky = ctx.createLinearGradient(0, 0, 0, S);
  sky.addColorStop(0, "#f7eedb");
  sky.addColorStop(0.48, "#f0dfc2");
  sky.addColorStop(1, "#e4c9a4");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, S, S);

  // rising sun
  const sunX = S * 0.715;
  const sunY = S * 0.255;
  const sunR = S * 0.2;
  ctx.fillStyle = "#cf4e2b";
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, TAU);
  ctx.clip();
  ctx.strokeStyle = "rgba(251, 243, 226, 0.34)";
  ctx.lineWidth = 5;
  for (let y = sunY - sunR; y < sunY + sunR; y += 38) {
    ctx.beginPath();
    ctx.moveTo(sunX - sunR - 4, y);
    ctx.lineTo(sunX + sunR + 4, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = "rgba(150, 64, 35, 0.34)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR + 12, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR + 26, 0, TAU);
  ctx.stroke();

  // sky bands
  // (kept sparse — the plate is designed for a clean edge trace)

  // birds
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  const birds = [
    [930, 170, 12], [978, 152, 8], [1010, 182, 10],
    [880, 205, 7], [300, 300, 8], [338, 284, 6],
  ];
  for (const [x, y, s] of birds) {
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.quadraticCurveTo(x - s * 0.45, y - s * 0.7, x, y - s * 0.12);
    ctx.quadraticCurveTo(x + s * 0.45, y - s * 0.7, x + s, y);
    ctx.stroke();
  }

  // distant ridge
  ctx.fillStyle = "#dac4a3";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 805);
  ctx.lineTo(90, 760);
  ctx.lineTo(160, 786);
  ctx.lineTo(250, 730);
  ctx.lineTo(330, 772);
  ctx.lineTo(420, 742);
  ctx.lineTo(520, 800);
  ctx.lineTo(1200, 800);
  ctx.lineTo(1200, 920);
  ctx.lineTo(0, 920);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fuji silhouette
  const mountain = (c) => {
    c.beginPath();
    c.moveTo(60, 1048);
    c.bezierCurveTo(260, 820, 455, 575, 600, 398);
    c.bezierCurveTo(715, 570, 900, 815, 1148, 1048);
    c.closePath();
  };

  ctx.save();
  mountain(ctx);
  ctx.fillStyle = "#f8f0df";
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = ink;
  ctx.stroke();

  // woodblock hatching
  ctx.save();
  mountain(ctx);
  ctx.clip();
  ctx.strokeStyle = "rgba(45, 35, 24, 0.86)";
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 10; i++) {
    const y = 640 + i * 42;
    ctx.beginPath();
    ctx.moveTo(50, y + 42);
    ctx.bezierCurveTo(340, y - 8, 820, y - 8, 1160, y + 46);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  // snow cap
  const snow = (c) => {
    c.beginPath();
    c.moveTo(600, 398);
    c.bezierCurveTo(546, 452, 496, 516, 452, 594);
    c.lineTo(487, 572);
    c.lineTo(520, 602);
    c.lineTo(553, 575);
    c.lineTo(586, 606);
    c.lineTo(619, 578);
    c.lineTo(653, 607);
    c.lineTo(686, 579);
    c.lineTo(718, 602);
    c.lineTo(749, 578);
    c.bezierCurveTo(704, 508, 654, 448, 600, 398);
    c.closePath();
  };
  ctx.fillStyle = rice;
  snow(ctx);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.strokeStyle = "rgba(33, 26, 19, 0.7)";
  ctx.lineWidth = 2;
  const ridges = [
    [600, 430, 490, 590],
    [600, 430, 552, 600],
    [600, 430, 619, 600],
    [600, 430, 686, 594],
    [600, 430, 735, 585],
  ];
  for (const [x1, y1, x2, y2] of ridges) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + 8, x2, y2);
    ctx.stroke();
  }

  // clouds in front of the mountain
  const cloud = (x0, y, w, h) => {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.bezierCurveTo(x0 + w * 0.16, y - h * 0.55, x0 + w * 0.3, y + h * 0.42, x0 + w * 0.46, y - h * 0.06);
    ctx.bezierCurveTo(x0 + w * 0.62, y - h * 0.5, x0 + w * 0.82, y + h * 0.34, x0 + w, y - h * 0.1);
    ctx.lineTo(x0 + w, y + h * 0.38);
    ctx.bezierCurveTo(x0 + w * 0.8, y + h * 0.78, x0 + w * 0.2, y + h * 0.78, x0, y + h * 0.42);
    ctx.closePath();
    ctx.fillStyle = "rgba(251, 243, 226, 0.92)";
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.stroke();
  };
  cloud(50, 720, 430, 36);
  cloud(710, 792, 430, 30);

  // foreground ground
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(0, 1104);
  ctx.lineTo(1200, 1104);
  ctx.lineTo(1200, 1200);
  ctx.lineTo(0, 1200);
  ctx.closePath();
  ctx.fill();

  // skyline
  ctx.fillStyle = ink;
  const buildings = [
    [0, 1010, 72, 100], [76, 968, 44, 142], [126, 1033, 84, 76],
    [214, 995, 36, 114], [620, 1018, 58, 92], [684, 978, 46, 132],
    [736, 1032, 74, 78], [816, 1000, 38, 110], [1090, 1020, 54, 90],
    [1148, 990, 42, 120],
  ];
  for (const [x, y, w, h] of buildings) {
    ctx.fillRect(x, y, w, h + 10);
    ctx.fillStyle = "#e8cfa9";
    ctx.fillRect(x + 8, y + 14, 5, 5);
    ctx.fillRect(x + w - 14, y + 32, 5, 5);
    ctx.fillStyle = ink;
  }

  // pagoda
  const pagoda = (cx, baseY) => {
    ctx.fillStyle = ink;
    const tiers = 5;
    for (let i = 0; i < tiers; i++) {
      const y = baseY - i * 42;
      const half = 78 - i * 9;
      ctx.beginPath();
      ctx.moveTo(cx - half - 16, y);
      ctx.quadraticCurveTo(cx, y - 22, cx + half + 16, y);
      ctx.lineTo(cx + half - 6, y + 12);
      ctx.quadraticCurveTo(cx, y + 2, cx - half + 6, y + 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(cx - 6, baseY - 42 * 5 - 6, 12, 20);
    ctx.fillRect(cx - 30, baseY - 20, 60, 22);
  };
  pagoda(1010, 1095);

  // torii gate
  const torii = (cx, ground) => {
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(cx - 112, ground);
    ctx.lineTo(cx - 112, ground - 250);
    ctx.moveTo(cx + 112, ground);
    ctx.lineTo(cx + 112, ground - 250);
    ctx.stroke();
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(cx - 178, ground - 268);
    ctx.quadraticCurveTo(cx, ground - 296, cx + 178, ground - 268);
    ctx.stroke();
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(cx - 142, ground - 208);
    ctx.lineTo(cx + 142, ground - 208);
    ctx.stroke();
  };
  torii(252, 1104);

  // pine boughs
  const bough = (x, y, dir, len) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + dir * len * 0.5, y - 26, x + dir * len, y - 12);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      const t = (i + 1) / 6;
      const px = x + dir * len * t;
      const py = y - 6 - Math.sin(t * Math.PI) * 16;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + dir * (10 + Math.abs(k) * 3), py - 26 + Math.abs(k) * 6);
        ctx.stroke();
      }
    }
  };
  bough(1180, 1160, -1, 260);
  bough(40, 1140, 1, 210);

  // vertical title and seal
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.font = '500 112px "Zen Old Mincho", "Yu Mincho", serif';
  ctx.fillText("富", 122, 238);
  ctx.fillText("士", 122, 358);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(122, 402);
  ctx.lineTo(122, 560);
  ctx.stroke();

  ctx.fillStyle = "#c14428";
  ctx.fillRect(76, 586, 92, 92);
  ctx.fillStyle = rice;
  ctx.font = '500 52px "Zen Old Mincho", "Yu Mincho", serif';
  ctx.fillText("軌", 122, 654);
}

/* ── Terrain ──────────────────────────────────────────────────── */

function drawTerrain(ctx, S) {
  const G = 300;
  const field = new Float32Array(G * G);
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  for (let y = 0; y < G; y++) {
    for (let x = 0; x < G; x++) {
      const nx = x / G;
      const ny = y / G;
      let v = 0.48;
      v += 0.23 * Math.sin(nx * 7.2 + 1.1) * Math.cos(ny * 5.7 - 0.4);
      v += 0.15 * Math.sin((nx + ny) * 9.4 + 0.7);
      v += 0.08 * Math.cos((nx - ny) * 14.0 + 0.2);
      v += 0.045 * Math.sin(nx * 26 + ny * 3.1) * Math.cos(ny * 22);
      v += 0.19 * Math.exp(-(((nx - 0.33) ** 2 + (ny - 0.37) ** 2) / 0.032));
      v += 0.13 * Math.exp(-(((nx - 0.73) ** 2 + (ny - 0.66) ** 2) / 0.018));
      field[y * G + x] = clamp01(v);
    }
  }

  // shaded relief backdrop
  const relief = document.createElement("canvas");
  relief.width = G;
  relief.height = G;
  const rctx = relief.getContext("2d");
  const img = rctx.createImageData(G, G);
  for (let y = 0; y < G; y++) {
    for (let x = 0; x < G; x++) {
      const i = y * G + x;
      const v = field[i];
      const xl = field[y * G + Math.max(0, x - 1)];
      const xr = field[y * G + Math.min(G - 1, x + 1)];
      const yu = field[Math.max(0, y - 1) * G + x];
      const yd = field[Math.min(G - 1, y + 1) * G + x];
      const shade = v + (xl - xr) * 0.9 + (yu - yd) * 0.9;
      const g = clamp01(0.52 + shade * 0.44);
      const j = i * 4;
      img.data[j] = img.data[j + 1] = img.data[j + 2] = (g * 255) | 0;
      img.data[j + 3] = 255;
    }
  }
  rctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(relief, 0, 0, S, S);

  // iso-lines
  const levels = [];
  for (let i = 0; i < 26; i++) levels.push(0.06 + (i / 25) * 0.9);
  const paths = contourLines(field, G, G, levels);
  const scale = S / G;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  for (let i = 0; i < paths.length; i++) {
    const p = paths[i];
    if (p.length < 4) continue;
    const index = i % 5 === 0;
    ctx.strokeStyle = index ? "rgba(24, 21, 17, 0.78)" : "rgba(42, 38, 31, 0.42)";
    ctx.lineWidth = (index ? 1.8 : 0.85) * (S / 1000);
    ctx.beginPath();
    ctx.moveTo(p[0][0] * scale, p[0][1] * scale);
    for (let k = 1; k < p.length; k++) ctx.lineTo(p[k][0] * scale, p[k][1] * scale);
    ctx.stroke();
  }

  // a few summit marks
  const rng = mulberry32(33);
  for (let i = 0; i < 34; i++) {
    const x = rng() * S;
    const y = rng() * S;
    ctx.strokeStyle = "rgba(24, 21, 17, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 2.4, y);
    ctx.lineTo(x + 2.4, y);
    ctx.moveTo(x, y - 2.4);
    ctx.lineTo(x, y + 2.4);
    ctx.stroke();
  }
}

/* ── Botanica ─────────────────────────────────────────────────── */

function drawBotanica(ctx, S) {
  const rng = mulberry32(0xb07a);
  ctx.fillStyle = "#fbfaf7";
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = "#191612";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const leaf = (len, wid, hatch, lw) => {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(wid, -len * 0.3, wid * 0.78, -len * 0.82, 0, -len);
    ctx.bezierCurveTo(-wid * 0.78, -len * 0.82, -wid, -len * 0.3, 0, 0);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, -len + 2);
    ctx.stroke();

    for (let k = 1; k <= 6; k++) {
      const t = k / 7;
      const yy = -len * t;
      const spread = wid * 0.56 * (1 - t * 0.65);
      ctx.lineWidth = lw * 0.72;
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.quadraticCurveTo(spread * 0.55, yy - len * 0.06, spread, yy - len * 0.13);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.quadraticCurveTo(-spread * 0.55, yy - len * 0.06, -spread, yy - len * 0.13);
      ctx.stroke();
    }

    if (hatch) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(wid, -len * 0.3, wid * 0.78, -len * 0.82, 0, -len);
      ctx.bezierCurveTo(-wid * 0.78, -len * 0.82, -wid, -len * 0.3, 0, 0);
      ctx.clip();
      ctx.lineWidth = 0.65;
      for (let x = -wid * 1.2; x <= wid * 1.2; x += 5.2) {
        ctx.beginPath();
        ctx.moveTo(x + len * 0.35, 6);
        ctx.lineTo(x - len * 0.35, -len - 6);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  const flower = (x, y, r, petals, seed) => {
    const r2 = mulberry32(seed);
    ctx.save();
    ctx.translate(x, y);
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.18);
      ctx.bezierCurveTo(r * 0.6, -r * 0.45, r * 0.52, -r * 1.05, 0, -r);
      ctx.bezierCurveTo(-r * 0.52, -r * 1.05, -r * 0.6, -r * 0.45, 0, -r * 0.18);
      ctx.stroke();

      ctx.lineWidth = 0.6;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.3);
        ctx.quadraticCurveTo((r2() - 0.5) * r * 0.3, -r * 0.62, 0, -r * 0.9);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 22; i++) {
      const a = r2() * Math.PI * 2;
      const rr = r2() * r * 0.16;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 1.25, 0, Math.PI * 2);
      ctx.fillStyle = "#191612";
      ctx.fill();
    }
    ctx.restore();
  };

  const stems = [
    { x0: 620, y0: 1120, cx: 430, cy: 830, x1: 300, y1: 330, leaves: 6, flower: 0 },
    { x0: 660, y0: 1120, cx: 760, cy: 760, x1: 690, y1: 230, leaves: 7, flower: 1 },
    { x0: 580, y0: 1120, cx: 930, cy: 850, x1: 980, y1: 460, leaves: 5, flower: 2 },
  ];

  stems.forEach((st, si) => {
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(st.x0, st.y0);
    ctx.bezierCurveTo(st.cx, st.cy, st.cx + (si - 1) * 40, st.cy - 120, st.x1, st.y1);
    ctx.stroke();

    for (let i = 1; i <= st.leaves; i++) {
      const t = i / (st.leaves + 1);
      const mt = 1 - t;
      const x = mt * mt * mt * st.x0 + 3 * mt * mt * t * st.cx + 3 * mt * t * t * (st.cx + (si - 1) * 40) + t * t * t * st.x1;
      const y = mt * mt * mt * st.y0 + 3 * mt * mt * t * st.cy + 3 * mt * t * t * (st.cy - 120) + t * t * t * st.y1;
      const side = i % 2 === 0 ? 1 : -1;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(side * (0.85 + rng() * 0.25) + (si - 1) * 0.15);
      leaf(150 + rng() * 65, 36 + rng() * 13, i % 3 === 0, 1.35);
      ctx.restore();
    }

    if (st.flower === 0) flower(300, 300, 92, 8, 9);
    if (st.flower === 1) flower(690, 205, 108, 10, 21);
    if (st.flower === 2) flower(980, 430, 76, 7, 44);
  });

  // grass tufts along the base
  for (let i = 0; i < 46; i++) {
    const x = 260 + rng() * 680;
    const h = 26 + rng() * 70;
    ctx.lineWidth = 0.85 + rng() * 0.7;
    ctx.beginPath();
    ctx.moveTo(x, 1140);
    ctx.quadraticCurveTo(x + (rng() - 0.5) * 60, 1140 - h * 0.6, x + (rng() - 0.5) * 110, 1140 - h);
    ctx.stroke();
  }
}

/* ── Moon ─────────────────────────────────────────────────────── */

function drawMoon(ctx, S) {
  const rng = mulberry32(0x600d);
  const bg = ctx.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, "#f4f2ec");
  bg.addColorStop(1, "#dedad1");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  const cx = S * 0.52;
  const cy = S * 0.5;
  const R = S * 0.345;

  const halo = ctx.createRadialGradient(cx - R * 0.2, cy - R * 0.25, R * 0.8, cx, cy, R * 1.28);
  halo.addColorStop(0, "rgba(120, 112, 100, 0)");
  halo.addColorStop(0.72, "rgba(120, 112, 100, 0.06)");
  halo.addColorStop(1, "rgba(90, 84, 74, 0.16)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.28, 0, Math.PI * 2);
  ctx.fill();

  const sphere = ctx.createRadialGradient(cx - R * 0.38, cy - R * 0.42, R * 0.1, cx, cy, R * 1.02);
  sphere.addColorStop(0, "#f7f4ec");
  sphere.addColorStop(0.42, "#d9d4c9");
  sphere.addColorStop(0.78, "#aaa398");
  sphere.addColorStop(1, "#7d776c");
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  // maria — broad dark plains
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2;
    const rr = rng() * R * 0.62;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    const rad = R * (0.16 + rng() * 0.2);
    const g = ctx.createRadialGradient(x - rad * 0.2, y - rad * 0.2, 0, x, y, rad);
    g.addColorStop(0, "rgba(104, 99, 90, 0.34)");
    g.addColorStop(0.7, "rgba(112, 106, 97, 0.2)");
    g.addColorStop(1, "rgba(112, 106, 97, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rad, rad * (0.6 + rng() * 0.5), rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // craters
  for (let i = 0; i < 48; i++) {
    const a = rng() * Math.PI * 2;
    const rr = Math.sqrt(rng()) * R * 0.94;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    const rad = R * (0.018 + Math.pow(rng(), 2.2) * 0.13);
    const rot = rng() * Math.PI;

    const shadow = ctx.createRadialGradient(
      x - rad * 0.35, y - rad * 0.35, rad * 0.05,
      x, y, rad
    );
    shadow.addColorStop(0, "rgba(84, 79, 71, 0.5)");
    shadow.addColorStop(0.62, "rgba(112, 106, 97, 0.36)");
    shadow.addColorStop(1, "rgba(150, 144, 134, 0)");
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.ellipse(x, y, rad, rad * (0.62 + rng() * 0.4), rot, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(245, 242, 234, 0.42)";
    ctx.lineWidth = Math.max(0.8, rad * 0.075);
    ctx.beginPath();
    ctx.ellipse(x + rad * 0.05, y + rad * 0.06, rad * 0.92, rad * 0.6, rot, Math.PI * 0.9, Math.PI * 1.85);
    ctx.stroke();

    if (rad > R * 0.06) {
      for (let k = 0; k < Math.floor(rad / 6); k++) {
        const ax = x + (rng() - 0.5) * rad * 1.3;
        const ay = y + (rng() - 0.5) * rad * 1.3;
        ctx.fillStyle = "rgba(100, 95, 86, 0.25)";
        ctx.beginPath();
        ctx.arc(ax, ay, 0.8 + rng() * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // fine regolith grain
  for (let i = 0; i < 7000; i++) {
    const a = rng() * Math.PI * 2;
    const rr = Math.sqrt(rng()) * R;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    const v = rng();
    ctx.fillStyle = v > 0.5 ? "rgba(255,255,255,0.16)" : "rgba(60,56,50,0.14)";
    ctx.fillRect(x, y, 1, 1);
  }

  // terminator
  const term = ctx.createLinearGradient(cx - R, cy - R, cx + R * 0.9, cy + R);
  term.addColorStop(0, "rgba(28, 25, 21, 0)");
  term.addColorStop(0.58, "rgba(28, 25, 21, 0.02)");
  term.addColorStop(1, "rgba(22, 20, 17, 0.42)");
  ctx.fillStyle = term;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore();

  ctx.strokeStyle = "rgba(64, 59, 52, 0.4)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
}
