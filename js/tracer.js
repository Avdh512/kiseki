/* ───────────────────────────────────────────────────────────────
   tracer.js — settings → ordered, ready-to-plot stroke document
   ─────────────────────────────────────────────────────────────── */

import {
  grayFromCanvas, blurGray, sobel, cannyEdge, percentileValue,
  traceSkeleton, contourLines, rdp, chaikin, dedupe,
  pathLength, orderStrokes, mulberry32,
} from "./imaging.js";

export const MAX_STROKES = 24000;
export const MAX_POINTS = 400000;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function traceImage(sourceCanvas, settings) {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const { gray } = grayFromCanvas(sourceCanvas);
  const blurred = blurGray(gray, w, h);
  const invert = Boolean(settings.invert) && settings.mode !== "edges";
  const work = invert ? Float32Array.from(blurred, (v) => 1 - v) : blurred;

  let strokes = [];
  const notes = [];

  if (settings.mode === "contours") {
    const n = Math.round(2 + (settings.detail / 100) * 8); // 2 → 10 levels
    const levels = [];
    if (n <= 1) levels.push(0.5);
    else for (let i = 0; i < n; i++) levels.push(0.14 + (i / (n - 1)) * 0.72);
    const paths = contourLines(work, w, h, levels);
    const smooth = settings.smoothing / 100;
    for (let i = 0; i < paths.length; i++) {
      let p = dedupe(paths[i]);
      if (p.length < 2) continue;
      if (pathLength(p) < Math.max(3, settings.minLength * 0.45)) continue;
      p = rdp(p, 0.7);
      if (smooth > 0.18 && p.length > 2) p = rdp(chaikin(p, 1), 0.42);
      if (p.length > 1) strokes.push(p);
    }
  } else if (settings.mode === "stipple") {
    const { mag, gx, gy, max } = sobel(work, w, h);
    const rng = mulberry32(1927);
    const detail = settings.detail / 100;
    const step = 11 - detail * 6; // 11px → 5px
    const maxMag = max || 1;
    const cap = 18000;

    const sample = (x, y) => {
      const x0 = clamp(Math.floor(x), 0, w - 1);
      const y0 = clamp(Math.floor(y), 0, h - 1);
      const x1 = Math.min(w - 1, x0 + 1);
      const y1 = Math.min(h - 1, y0 + 1);
      const fx = x - x0;
      const fy = y - y0;
      const a = work[y0 * w + x0];
      const b = work[y0 * w + x1];
      const c = work[y1 * w + x0];
      const d = work[y1 * w + x1];
      return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
    };

    for (let y = step * 0.5; y < h; y += step) {
      for (let x = step * 0.5; x < w; x += step) {
        const px = x + (rng() - 0.5) * step * 0.9;
        const py = y + (rng() - 0.5) * step * 0.9;
        if (px < 1 || py < 1 || px > w - 2 || py > h - 2) continue;
        const g = sample(px, py);
        const ink = 1 - g;
        const tone = Math.max(0, ink - 0.16) / 0.84;
        if (tone <= 0.015) continue;
        const ix = (py | 0) * w + (px | 0);
        const edge = Math.min(1, (mag[ix] / maxMag) * 1.8);
        const density = clamp(Math.pow(tone, 1.5) * 1.1 + edge * 0.2 * tone, 0, 1);
        if (rng() > density) continue;
        const ang = Math.atan2(gy[ix], gx[ix]) + Math.PI / 2 + (rng() - 0.5) * 0.55;
        const len = (1.4 + tone * 3.8) * (0.7 + rng() * 0.65);
        const dx = Math.cos(ang) * len * 0.5;
        const dy = Math.sin(ang) * len * 0.5;
        strokes.push([[px - dx, py - dy], [px + dx, py + dy]]);
        if (strokes.length >= cap) break;
      }
      if (strokes.length >= cap) break;
    }
  } else {
    const edges = cannyEdge(work, w, h, settings.detail);
    const raw = traceSkeleton(edges, w, h);
    const smooth = settings.smoothing / 100;
    const eps = 1.15 - (settings.detail / 100) * 0.6;

    for (let i = 0; i < raw.length; i++) {
      let p = dedupe(raw[i]);
      if (p.length < 2) continue;
      if (pathLength(p) < settings.minLength) continue;
      p = rdp(p, eps);
      if (smooth > 0.12 && p.length > 2) {
        p = chaikin(p, smooth > 0.68 ? 2 : 1);
        p = rdp(p, 0.34 + (1 - smooth) * 0.3);
      }
      if (p.length > 1) strokes.push(p);
    }
  }

  // Hard caps keep playback fluid on very complex plates.
  const cappedByStrokes = strokes.length > MAX_STROKES;
  if (cappedByStrokes) {
    const lengths = strokes.map(pathLength).sort((a, b) => a - b);
    const cut = lengths[lengths.length - MAX_STROKES];
    strokes = strokes.filter((s) => pathLength(s) >= cut).slice(0, MAX_STROKES);
  }

  let totalPts = 0;
  for (let i = 0; i < strokes.length; i++) totalPts += strokes[i].length;
  const cappedByPoints = totalPts > MAX_POINTS;
  if (cappedByPoints) {
    const stride = Math.ceil(totalPts / MAX_POINTS);
    if (stride > 1) {
      const next = [];
      for (let i = 0; i < strokes.length; i++) {
        const s = strokes[i];
        if (s.length <= 2) { next.push(s); continue; }
        const keep = [s[0]];
        for (let k = 1; k < s.length - 1; k += stride) keep.push(s[k]);
        keep.push(s[s.length - 1]);
        if (keep.length > 1) next.push(keep);
      }
      strokes = next;
    }
  }

  strokes = orderStrokes(strokes).filter((s) => s.length > 1);

  const prefix = new Float64Array(strokes.length + 1);
  let totalLength = 0;
  let points = 0;
  for (let i = 0; i < strokes.length; i++) {
    totalLength += pathLength(strokes[i]);
    prefix[i + 1] = totalLength;
    points += strokes[i].length;
  }

  if (cappedByStrokes || cappedByPoints) {
    notes.push("Detail capped to keep playback smooth");
  }

  const duration = Math.max(
    1.2,
    totalLength / 6500,
    settings.mode === "stipple" ? strokes.length * 0.0045 : 0
  );

  return {
    w,
    h,
    strokes,
    prefix,
    totalLength,
    duration,
    stats: {
      strokes: strokes.length,
      points,
      totalLength,
      duration,
      capped: cappedByStrokes || cappedByPoints,
      cappedByStrokes,
      cappedByPoints,
      mode: settings.mode,
      notes,
    },
    positionAt(progress) {
      const total = totalLength;
      if (!strokes.length || total <= 0) {
        return { index: 0, local: 0, point: [w * 0.5, h * 0.5] };
      }
      const p = clamp(progress, 0, 1);
      let d = p * total;
      if (p >= 1) {
        const s = strokes[strokes.length - 1];
        return { index: strokes.length, local: 0, point: s[s.length - 1].slice() };
      }
      let lo = 0;
      let hi = strokes.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (prefix[mid + 1] < d) lo = mid + 1;
        else hi = mid;
      }
      const index = lo;
      let local = d - prefix[index];
      const s = strokes[index];
      let acc = 0;
      for (let i = 1; i < s.length; i++) {
        const seg = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
        if (acc + seg >= local) {
          const t = seg > 0 ? (local - acc) / seg : 0;
          return {
            index,
            local,
            point: [
              s[i - 1][0] + (s[i][0] - s[i - 1][0]) * t,
              s[i - 1][1] + (s[i][1] - s[i - 1][1]) * t,
            ],
          };
        }
        acc += seg;
      }
      return { index, local, point: s[s.length - 1].slice() };
    },
  };
}
