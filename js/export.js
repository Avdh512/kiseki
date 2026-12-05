/* ───────────────────────────────────────────────────────────────
   export.js — SVG, PNG and stroke-data writers
   ─────────────────────────────────────────────────────────────── */

import { THEMES } from "./renderer.js";

const r2 = (v) => Math.round(v * 100) / 100;

function themeOf(settings) {
  return THEMES[settings.bg] || THEMES.studio;
}

function strokeWidthFor(doc, settings) {
  return settings.width * (doc.w / 1000);
}

export function buildSvg(doc, settings) {
  const theme = themeOf(settings);
  const width = strokeWidthFor(doc, settings);
  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${doc.w} ${doc.h}" width="${doc.w}" height="${doc.h}" role="img" aria-label="KISEKI traced drawing">`
  );
  parts.push(`<title>KISEKI trace</title>`);
  parts.push(
    `<desc>Vector plot generated locally with KISEKI — ${doc.stats.strokes} strokes, ${doc.stats.points} points.</desc>`
  );
  parts.push(`<rect width="${doc.w}" height="${doc.h}" fill="${theme.bg}"/>`);
  parts.push(
    `<g fill="none" stroke="${settings.ink}" stroke-width="${r2(width)}" stroke-linecap="round" stroke-linejoin="round" shape-rendering="geometricPrecision">`
  );

  const d = [];
  for (let i = 0; i < doc.strokes.length; i++) {
    const s = doc.strokes[i];
    if (s.length < 2) continue;
    d.push(`M${r2(s[0][0])} ${r2(s[0][1])}`);
    for (let k = 1; k < s.length; k++) d.push(`L${r2(s[k][0])} ${r2(s[k][1])}`);
  }
  parts.push(`<path d="${d.join("")}"/>`);
  parts.push("</g></svg>");
  return parts.join("\n");
}

export function buildStrokeData(doc, settings, meta = {}) {
  return JSON.stringify(
    {
      generator: "KISEKI Trace Atelier",
      version: 1,
      format: "kiseki-strokes",
      created: new Date().toISOString(),
      canvas: { width: doc.w, height: doc.h },
      style: {
        background: settings.bg,
        backgroundHex: themeOf(settings).bg,
        ink: settings.ink,
        strokeWidth: r2(strokeWidthFor(doc, settings)),
        linecap: "round",
        linejoin: "round",
      },
      timing: {
        durationSeconds: r2(doc.duration),
        speedCurve: "constant",
        averagePixelsPerSecond: r2(doc.totalLength / Math.max(0.001, doc.duration)),
        strokeOrder: "hilbert + nearest-end",
      },
      stats: {
        strokes: doc.stats.strokes,
        points: doc.stats.points,
        pathLength: r2(doc.stats.totalLength),
        capped: doc.stats.capped,
      },
      meta,
      strokes: doc.strokes.map((s) =>
        s.map((p) => [r2(p[0]), r2(p[1])])
      ),
    },
    null,
    1
  );
}

export function exportSvgFile(doc, settings, name) {
  const svg = buildSvg(doc, settings);
  downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${safeName(name)}-kiseki.svg`);
}

export async function exportPngFile(doc, settings, name, scale = 2) {
  const w = Math.min(3200, Math.round(doc.w * scale));
  const h = Math.min(3200, Math.round(doc.h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const theme = themeOf(settings);

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, w, h);

  const s = w / doc.w;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.strokeStyle = settings.ink;
  ctx.lineWidth = strokeWidthFor(doc, settings);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (let i = 0; i < doc.strokes.length; i++) {
    const pts = doc.strokes[i];
    if (pts.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
    ctx.stroke();
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (blob) downloadBlob(blob, `${safeName(name)}-kiseki@2x.png`);
}

export function exportJsonFile(doc, settings, name) {
  const json = buildStrokeData(doc, settings, { name });
  downloadBlob(
    new Blob([json], { type: "application/json;charset=utf-8" }),
    `${safeName(name)}-kiseki.json`
  );
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function safeName(name) {
  return (
    String(name || "untitled")
      .toLowerCase()
      .replace(/\.[a-z0-9]+$/i, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "untitled"
  );
}
