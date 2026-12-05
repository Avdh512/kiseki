/* ───────────────────────────────────────────────────────────────
   imaging.js — pixel → vector primitives
   Grayscale, blur, Sobel, Zhang–Suen thinning, marching squares,
   skeleton walking, simplification and Hilbert ordering.
   ─────────────────────────────────────────────────────────────── */

export const NEIGHBORS = [
  [0, -1], [1, 0], [0, 1], [-1, 0],
  [-1, -1], [1, -1], [1, 1], [-1, 1],
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function grayFromCanvas(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Float32Array(w * h);
  for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
    const a = data[j + 3] / 255;
    const r = data[j] * a + 255 * (1 - a);
    const g = data[j + 1] * a + 255 * (1 - a);
    const b = data[j + 2] * a + 255 * (1 - a);
    gray[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }
  return { gray, w, h };
}

export function blurGray(src, w, h) {
  return gaussianBlur(src, w, h, 1.15);
}

export function gaussianBlur(src, w, h, sigma = 1.4) {
  const radius = Math.max(1, Math.ceil(sigma * 2.6));
  const size = radius * 2 + 1;
  const kernel = new Float32Array(size);
  let ksum = 0;
  for (let i = -radius; i <= radius; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma));
    kernel[i + radius] = v;
    ksum += v;
  }
  for (let i = 0; i < size; i++) kernel[i] /= ksum;

  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let i = -radius; i <= radius; i++) {
        let xx = x + i;
        if (xx < 0) xx = 0;
        else if (xx >= w) xx = w - 1;
        sum += src[row + xx] * kernel[i + radius];
      }
      tmp[row + x] = sum;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let i = -radius; i <= radius; i++) {
        let yy = y + i;
        if (yy < 0) yy = 0;
        else if (yy >= h) yy = h - 1;
        sum += tmp[yy * w + x] * kernel[i + radius];
      }
      out[y * w + x] = sum;
    }
  }
  return out;
}

export function sobel(gray, w, h) {
  const mag = new Float32Array(w * h);
  const gx = new Float32Array(w * h);
  const gy = new Float32Array(w * h);
  let max = 0;

  for (let y = 0; y < h; y++) {
    const ym = y === 0 ? 0 : y - 1;
    const yp = y === h - 1 ? h - 1 : y + 1;
    for (let x = 0; x < w; x++) {
      const xm = x === 0 ? 0 : x - 1;
      const xp = x === w - 1 ? w - 1 : x + 1;
      const a = gray[ym * w + xm];
      const b = gray[ym * w + x];
      const c = gray[ym * w + xp];
      const d = gray[y * w + xm];
      const e = gray[y * w + xp];
      const f = gray[yp * w + xm];
      const g = gray[yp * w + x];
      const k = gray[yp * w + xp];

      const dx = c + 2 * e + k - (a + 2 * d + f);
      const dy = f + 2 * g + k - (a + 2 * b + c);
      const i = y * w + x;
      gx[i] = dx;
      gy[i] = dy;
      const m = Math.sqrt(dx * dx + dy * dy);
      mag[i] = m;
      if (m > max) max = m;
    }
  }
  return { mag, gx, gy, max };
}

export function percentileValue(values, pct) {
  let max = 0;
  for (let i = 0; i < values.length; i++) if (values[i] > max) max = values[i];
  if (max <= 0) return 0;
  const bins = 512;
  const hist = new Uint32Array(bins);
  const scale = (bins - 1) / max;
  for (let i = 0; i < values.length; i++) {
    hist[(values[i] * scale) | 0]++;
  }
  const target = values.length * (pct / 100);
  let acc = 0;
  for (let i = 0; i < bins; i++) {
    acc += hist[i];
    if (acc >= target) return i / scale;
  }
  return max;
}

/* ── Canny edge map: blur → sobel → NMS → hysteresis ──────────── */

export function nonMaxSuppression(mag, gx, gy, w, h) {
  const out = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    let i = y * w + 1;
    for (let x = 1; x < w - 1; x++, i++) {
      const m = mag[i];
      if (m <= 0.0001) continue;
      let angle = (Math.atan2(gy[i], gx[i]) * 180) / Math.PI;
      if (angle < 0) angle += 180;
      let a;
      let b;
      if (angle < 22.5 || angle >= 157.5) {
        a = mag[i - 1];
        b = mag[i + 1];
      } else if (angle < 67.5) {
        // gradient points SE/NW in screen coordinates
        a = mag[i + w + 1];
        b = mag[i - w - 1];
      } else if (angle < 112.5) {
        a = mag[i - w];
        b = mag[i + w];
      } else {
        // gradient points SW/NE
        a = mag[i + w - 1];
        b = mag[i - w + 1];
      }
      if (m >= a && m >= b) out[i] = m;
    }
  }
  return out;
}

export function hysteresis(nms, low, high, w, h) {
  const out = new Uint8Array(w * h);
  const stack = [];
  for (let i = 0; i < nms.length; i++) {
    if (nms[i] >= high) {
      out[i] = 1;
      stack.push(i);
    }
  }
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    const y = (i / w) | 0;
    for (let ky = -1; ky <= 1; ky++) {
      for (let kx = -1; kx <= 1; kx++) {
        if (kx === 0 && ky === 0) continue;
        const nx = x + kx;
        const ny = y + ky;
        if (nx < 1 || ny < 1 || nx >= w - 1 || ny >= h - 1) continue;
        const j = ny * w + nx;
        if (!out[j] && nms[j] >= low) {
          out[j] = 1;
          stack.push(j);
        }
      }
    }
  }
  return out;
}

export function cannyEdge(gray, w, h, detail) {
  const d = Math.max(0, Math.min(1, detail / 100));
  const sigma = 2.35 - d * 1.25; // 2.35 → 1.1
  const smooth = gaussianBlur(gray, w, h, sigma);
  const { mag, gx, gy, max } = sobel(smooth, w, h);
  const highPct = 99.35 - d * 32; // 99.35% → 67.35%
  const high = Math.max(percentileValue(mag, highPct), max * 0.075, 0.05);
  const low = high * 0.38;
  const nms = nonMaxSuppression(mag, gx, gy, w, h);
  return hysteresis(nms, low, high, w, h);
}

/* Zhang–Suen thinning → 1 px skeleton */
export function thin(binary, w, h) {
  const img = binary.slice();
  let changed = true;
  let guard = 0;

  while (changed && guard++ < 80) {
    changed = false;
    for (let step = 0; step < 2; step++) {
      const remove = [];
      for (let y = 1; y < h - 1; y++) {
        let i = y * w + 1;
        for (let x = 1; x < w - 1; x++, i++) {
          if (!img[i]) continue;
          const p2 = img[i - w];
          const p3 = img[i - w + 1];
          const p4 = img[i + 1];
          const p5 = img[i + w + 1];
          const p6 = img[i + w];
          const p7 = img[i + w - 1];
          const p8 = img[i - 1];
          const p9 = img[i - w - 1];
          const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (B < 2 || B > 6) continue;

          let A = 0;
          if (p2 === 0 && p3 === 1) A++;
          if (p3 === 0 && p4 === 1) A++;
          if (p4 === 0 && p5 === 1) A++;
          if (p5 === 0 && p6 === 1) A++;
          if (p6 === 0 && p7 === 1) A++;
          if (p7 === 0 && p8 === 1) A++;
          if (p8 === 0 && p9 === 1) A++;
          if (p9 === 0 && p2 === 1) A++;
          if (A !== 1) continue;

          if (step === 0) {
            if (p2 * p4 * p6 !== 0 || p4 * p6 * p8 !== 0) continue;
          } else {
            if (p2 * p4 * p8 !== 0 || p2 * p6 * p8 !== 0) continue;
          }
          remove.push(i);
        }
      }
      if (remove.length) {
        changed = true;
        for (let k = 0; k < remove.length; k++) img[remove[k]] = 0;
      }
    }
  }
  return img;
}

export function traceSkeleton(skeleton, w, h) {
  const visited = new Uint8Array(w * h);
  const deg = new Uint8Array(w * h);
  const area = w * h;

  const on = (x, y) => skeleton[y * w + x] === 1;

  // Degree over a cleaned skeleton graph: diagonal links are ignored
  // when both share an orthogonal neighbour (they triangulate corners
  // and create false junctions that fragment otherwise-smooth paths).
  for (let y = 1; y < h - 1; y++) {
    let i = y * w + 1;
    for (let x = 1; x < w - 1; x++, i++) {
      if (!skeleton[i]) continue;
      let d = 0;
      for (let k = 0; k < 8; k++) {
        const dx = NEIGHBORS[k][0];
        const dy = NEIGHBORS[k][1];
        const ax = x + dx;
        const ay = y + dy;
        if (!on(ax, ay)) continue;
        if (dx !== 0 && dy !== 0 && on(x + dx, y) && on(x, y + dy)) continue;
        d++;
      }
      deg[i] = d;
    }
  }

  const paths = [];
  const order = NEIGHBORS;

  function walk(sx, sy) {
    const pts = [[sx + 0.5, sy + 0.5]];
    visited[sy * w + sx] = 1;
    let x = sx;
    let y = sy;
    let dx = 0;
    let dy = 0;
    let guard = 0;

    while (guard++ < area) {
      let best = -1;
      let bestScore = -Infinity;
      let nx = -1;
      let ny = -1;
      for (let k = 0; k < 8; k++) {
        const kx = order[k][0];
        const ky = order[k][1];
        const ax = x + kx;
        const ay = y + ky;
        if (ax < 1 || ay < 1 || ax >= w - 1 || ay >= h - 1) continue;
        const ni = ay * w + ax;
        if (!skeleton[ni] || visited[ni]) continue;
        if (kx !== 0 && ky !== 0 && on(x + kx, y) && on(x, y + ky)) continue;
        // Continue through crossings along the straightest available edge.
        let score;
        if (dx === 0 && dy === 0) {
          score = 4 - Math.abs(kx) - Math.abs(ky) * 0.5;
        } else {
          const len = Math.hypot(kx, ky);
          score = (dx * kx + dy * ky) / len;
          score += (kx === 0 || ky === 0) ? 0.06 : 0;
        }
        if (score > bestScore) {
          bestScore = score;
          best = k;
          nx = ax;
          ny = ay;
        }
      }
      if (best < 0) break;
      const ni = ny * w + nx;
      visited[ni] = 1;
      dx = order[best][0];
      dy = order[best][1];
      pts.push([nx + 0.5, ny + 0.5]);
      x = nx;
      y = ny;
    }

    if (pts.length > 2) {
      const a = pts[0];
      const b = pts[pts.length - 1];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.5) {
        pts.push([a[0], a[1]]);
      }
    }
    return pts;
  }

  // walks that start at endpoints
  for (let y = 1; y < h - 1; y++) {
    let i = y * w + 1;
    for (let x = 1; x < w - 1; x++, i++) {
      if (skeleton[i] && deg[i] === 1 && !visited[i]) {
        paths.push(walk(x, y));
      }
    }
  }
  // closed loops and isolated leftovers
  for (let i = 0; i < skeleton.length; i++) {
    if (!skeleton[i] || visited[i]) continue;
    const x = i % w;
    const y = (i / w) | 0;
    paths.push(walk(x, y));
  }
  return paths;
}

/* ── marching squares iso-contours ─────────────────────────────── */

export function contourLines(gray, w, h, levels) {
  const segs = [];

  for (let li = 0; li < levels.length; li++) {
    const t = levels[li];
    for (let y = 0; y < h - 1; y++) {
      const row = y * w;
      const next = row + w;
      for (let x = 0; x < w - 1; x++) {
        const tl = gray[row + x];
        const tr = gray[row + x + 1];
        const bl = gray[next + x];
        const br = gray[next + x + 1];
        let idx = 0;
        if (tl > t) idx |= 8;
        if (tr > t) idx |= 4;
        if (br > t) idx |= 2;
        if (bl > t) idx |= 1;
        if (idx === 0 || idx === 15) continue;

        const topX = x + (t - tl) / (tr - tl || 1e-9);
        const rightY = y + (t - tr) / (br - tr || 1e-9);
        const bottomX = x + (t - bl) / (br - bl || 1e-9);
        const leftY = y + (t - tl) / (bl - tl || 1e-9);

        const T = [topX, y];
        const R = [x + 1, rightY];
        const B = [bottomX, y + 1];
        const L = [x, leftY];

        switch (idx) {
          case 1: segs.push(L, B); break;
          case 2: segs.push(B, R); break;
          case 3: segs.push(L, R); break;
          case 4: segs.push(T, R); break;
          case 5: {
            const center = (tl + tr + bl + br) * 0.25;
            if (center > t) { segs.push(L, T, B, R); }
            else { segs.push(L, B, T, R); }
            break;
          }
          case 6: segs.push(T, B); break;
          case 7: segs.push(L, T); break;
          case 8: segs.push(L, T); break;
          case 9: segs.push(T, B); break;
          case 10: {
            const center = (tl + tr + bl + br) * 0.25;
            if (center > t) { segs.push(T, R, L, B); }
            else { segs.push(L, T, B, R); }
            break;
          }
          case 11: segs.push(T, R); break;
          case 12: segs.push(L, R); break;
          case 13: segs.push(B, R); break;
          case 14: segs.push(L, B); break;
          default: break;
        }
      }
    }
  }

  return chainSegments(segs);
}

function key(x, y) {
  return `${x.toFixed(2)},${y.toFixed(2)}`;
}

function chainSegments(segs) {
  const map = new Map();
  for (let i = 0; i < segs.length; i += 2) {
    const id = i >> 1;
    const a = segs[i];
    const b = segs[i + 1];
    const ka = key(a[0], a[1]);
    const kb = key(b[0], b[1]);
    let arr = map.get(ka);
    if (arr) arr.push(id);
    else map.set(ka, [id]);
    arr = map.get(kb);
    if (arr) arr.push(id);
    else map.set(kb, [id]);
  }

  const count = segs.length / 2;
  const used = new Uint8Array(count);
  const paths = [];

  const step = (fromKey, id) => {
    const a = segs[id * 2];
    const b = segs[id * 2 + 1];
    return key(a[0], a[1]) === fromKey ? b : a;
  };

  for (let s = 0; s < count; s++) {
    if (used[s]) continue;
    used[s] = 1;
    const a0 = segs[s * 2];
    const b0 = segs[s * 2 + 1];
    const forward = [b0];
    let endKey = key(b0[0], b0[1]);
    let guard = 0;

    while (guard++ < count) {
      const ids = map.get(endKey);
      if (!ids) break;
      let nextId = -1;
      for (let k = 0; k < ids.length; k++) {
        if (!used[ids[k]]) { nextId = ids[k]; break; }
      }
      if (nextId < 0) break;
      used[nextId] = 1;
      const p = step(endKey, nextId);
      forward.push(p);
      endKey = key(p[0], p[1]);
    }

    const backward = [];
    let startKey = key(a0[0], a0[1]);
    guard = 0;
    while (guard++ < count) {
      const ids = map.get(startKey);
      if (!ids) break;
      let nextId = -1;
      for (let k = 0; k < ids.length; k++) {
        if (!used[ids[k]]) { nextId = ids[k]; break; }
      }
      if (nextId < 0) break;
      used[nextId] = 1;
      const p = step(startKey, nextId);
      backward.push(p);
      startKey = key(p[0], p[1]);
    }

    const pts = [];
    for (let k = backward.length - 1; k >= 0; k--) pts.push(backward[k]);
    pts.push(a0, b0);
    for (let k = 1; k < forward.length; k++) pts.push(forward[k]);
    paths.push(pts);
  }
  return paths;
}

/* ── geometry helpers ─────────────────────────────────────────── */

export function pathLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return len;
}

export function rdp(points, eps) {
  const n = points.length;
  if (n < 3) return points.slice();
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  const eps2 = eps * eps;

  while (stack.length) {
    const [a, b] = stack.pop();
    const x1 = points[a][0];
    const y1 = points[a][1];
    const x2 = points[b][0];
    const y2 = points[b][1];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1e-9;
    let maxD = -1;
    let idx = -1;

    for (let i = a + 1; i < b; i++) {
      const px = points[i][0] - x1;
      const py = points[i][1] - y1;
      let t = (px * dx + py * dy) / len2;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const ex = px - t * dx;
      const ey = py - t * dy;
      const d = ex * ex + ey * ey;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > eps2 && idx > 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }

  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(points[i]);
  return out;
}

export function chaikin(points, iterations = 1) {
  let pts = points;
  for (let it = 0; it < iterations; it++) {
    if (pts.length < 3) break;
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

export function dedupe(points) {
  if (!points.length) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    const q = out[out.length - 1];
    if (Math.abs(p[0] - q[0]) > 0.001 || Math.abs(p[1] - q[1]) > 0.001) out.push(p);
  }
  return out;
}

export function hilbertIndex(x, y) {
  const order = 10;
  const n = 1 << order;
  let ix = Math.min(n - 1, Math.max(0, (x * n) | 0));
  let iy = Math.min(n - 1, Math.max(0, (y * n) | 0));
  let d = 0;
  for (let s = n >> 1; s > 0; s >>= 1) {
    const rx = (ix & s) > 0 ? 1 : 0;
    const ry = (iy & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (ry === 0) {
      if (rx === 1) {
        ix = n - 1 - ix;
        iy = n - 1 - iy;
      }
      const t = ix;
      ix = iy;
      iy = t;
    }
  }
  return d;
}

export function orderStrokes(strokes) {
  if (!strokes.length) return strokes;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    const a = s[0];
    const b = s[s.length - 1];
    const cx = (a[0] + b[0]) * 0.5;
    const cy = (a[1] + b[1]) * 0.5;
    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;
  }
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const span = Math.max(spanX, spanY);

  const items = strokes.map((s) => {
    const a = s[0];
    const b = s[s.length - 1];
    const nx = ((a[0] + b[0]) * 0.5 - minX) / span;
    const ny = ((a[1] + b[1]) * 0.5 - minY) / span;
    return { s, d: hilbertIndex(nx, ny) };
  });
  items.sort((a, b) => a.d - b.d);

  const out = [];
  let px = 0;
  let py = 0;
  for (let i = 0; i < items.length; i++) {
    const s = items[i].s;
    const first = s[0];
    const last = s[s.length - 1];
    const dFirst = (first[0] - px) ** 2 + (first[1] - py) ** 2;
    const dLast = (last[0] - px) ** 2 + (last[1] - py) ** 2;
    if (dLast < dFirst) s.reverse();
    px = s[s.length - 1][0];
    py = s[s.length - 1][1];
    out.push(s);
  }
  return out;
}
