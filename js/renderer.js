/* ───────────────────────────────────────────────────────────────
   renderer.js — canvas plotter with incremental commit cache
   Completed strokes are cached offscreen; the live stroke and pen
   head are redrawn each frame. Handles seek/scrub rebuilds.
   ─────────────────────────────────────────────────────────────── */

export const THEMES = {
  studio: {
    bg: "#141b1a",
    grid: "rgba(239, 224, 195, 0.075)",
    gridStrong: "rgba(239, 224, 195, 0.18)",
    live: "#e3b45e",
    pen: "#e3b45e",
    halo: "rgba(216, 111, 62, 0.20)",
    vignette: "rgba(0, 0, 0, 0.32)",
    defaultInk: "#F1E4C8",
  },
  paper: {
    bg: "#f2e8d6",
    grid: "rgba(58, 45, 30, 0.085)",
    gridStrong: "rgba(58, 45, 30, 0.19)",
    live: "#b8432a",
    pen: "#cf4e2b",
    halo: "rgba(207, 78, 43, 0.16)",
    vignette: "rgba(120, 80, 40, 0.08)",
    defaultInk: "#211A13",
  },
  blueprint: {
    bg: "#0f1a2b",
    grid: "rgba(233, 205, 158, 0.08)",
    gridStrong: "rgba(233, 205, 158, 0.18)",
    live: "#e3b45e",
    pen: "#e3b45e",
    halo: "rgba(216, 111, 62, 0.15)",
    vignette: "rgba(0, 0, 0, 0.3)",
    defaultInk: "#EFE3CA",
  },
};

const DPR_MAX = 2;

function rgba(hex, alpha) {
  const h = hex.replace("#", "");
  const v = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(v, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export class PlotRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.commit = document.createElement("canvas");
    this.cctx = this.commit.getContext("2d");
    this.doc = null;
    this.settings = {
      bg: "studio",
      ink: "#211A13",
      width: 1.4,
      glow: true,
      travel: false,
      reference: false,
    };
    this.progress = 0;
    this.dpr = 1;
    this.cssW = 0;
    this.cssH = 0;
    this.devW = 0;
    this.devH = 0;
    this.layout = { scale: 1, ox: 0, oy: 0 };
    this.commitCount = 0;
    this.commitEnd = null;
    this.baseDirty = true;
    this.lastSize = "";
    this.theme = THEMES.studio;

    this.resizeObserver = new ResizeObserver(() => {
      this.syncSize();
      this.baseDirty = true;
      this.commitCount = 0;
      this.commitEnd = null;
      this.render(this.progress);
    });
    this.resizeObserver.observe(canvas);
  }

  setDoc(doc) {
    this.doc = doc;
    this.commitCount = 0;
    this.commitEnd = null;
    this.progress = 0;
    this.baseDirty = true;
    this.render(0);
  }

  setStyle(patch) {
    Object.assign(this.settings, patch);
    this.theme = THEMES[this.settings.bg] || THEMES.studio;
    this.baseDirty = true;
    this.commitCount = 0;
    this.commitEnd = null;
    this.render(this.progress);
  }

  invalidate() {
    this.baseDirty = true;
    this.commitCount = 0;
    this.commitEnd = null;
  }

  syncSize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(DPR_MAX, window.devicePixelRatio || 1);
    const key = `${w}x${h}@${dpr}`;
    if (key === this.lastSize) return false;
    this.lastSize = key;
    this.cssW = w;
    this.cssH = h;
    this.dpr = dpr;
    this.devW = Math.round(w * dpr);
    this.devH = Math.round(h * dpr);
    this.canvas.width = this.devW;
    this.canvas.height = this.devH;
    this.commit.width = this.devW;
    this.commit.height = this.devH;
    this.baseDirty = true;
    this.commitCount = 0;
    this.commitEnd = null;
    return true;
  }

  computeLayout() {
    const w = this.cssW;
    const h = this.cssH;
    const small = w < 640 || h < 460;
    const left = small ? 22 : 46;
    const right = small ? 22 : 46;
    const top = small ? 46 : 54;
    const bottom = small ? 104 : 88;
    const availW = Math.max(20, w - left - right);
    const availH = Math.max(20, h - top - bottom);
    let scale = 1;
    let docW = 1;
    let docH = 1;
    if (this.doc) {
      docW = this.doc.w;
      docH = this.doc.h;
      scale = Math.min(availW / docW, availH / docH);
    }
    const ox = left + (availW - docW * scale) / 2;
    const oy = top + (availH - docH * scale) / 2;
    this.layout = { scale, ox, oy };
    this.theme = THEMES[this.settings.bg] || THEMES.studio;
  }

  toScreen(p) {
    const { scale, ox, oy } = this.layout;
    return [ox + p[0] * scale, oy + p[1] * scale];
  }

  drawBase(ctx) {
    const { cssW: w, cssH: h, dpr } = this;
    const theme = this.theme;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, w, h);

    // warm horizon glow — the plate atmosphere
    if (theme.halo) {
      const halo = ctx.createRadialGradient(
        w * 0.78, h * 0.2, 0,
        w * 0.78, h * 0.2, Math.max(w, h) * 0.58
      );
      halo.addColorStop(0, theme.halo);
      halo.addColorStop(0.55, theme.halo.replace(/[\d.]+\)$/, "0.04)"));
      halo.addColorStop(1, theme.halo.replace(/[\d.]+\)$/, "0)"));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);
    }

    // editorial grid
    const gap = w < 640 ? 46 : 64;
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    for (let x = gap; x < w; x += gap) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = gap; y < h; y += gap) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }

    // registration crosses
    ctx.strokeStyle = theme.gridStrong;
    const crossGap = gap * 3;
    for (let y = crossGap; y < h; y += crossGap) {
      for (let x = crossGap; x < w; x += crossGap) {
        ctx.beginPath();
        ctx.moveTo(x - 3, y);
        ctx.lineTo(x + 3, y);
        ctx.moveTo(x, y - 3);
        ctx.lineTo(x, y + 3);
        ctx.stroke();
      }
    }

    // ghost reference
    if (this.settings.reference && this.doc && this.doc.source) {
      const { scale, ox, oy } = this.layout;
      ctx.save();
      ctx.globalAlpha = this.settings.bg === "paper" ? 0.14 : 0.1;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(this.doc.source, ox, oy, this.doc.w * scale, this.doc.h * scale);
      ctx.restore();
    }

    // vignette
    const g = ctx.createRadialGradient(
      w * 0.5, h * 0.48, Math.min(w, h) * 0.25,
      w * 0.5, h * 0.5, Math.max(w, h) * 0.72
    );
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, theme.vignette);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  imageWidth() {
    if (!this.doc) return 1.4;
    const base = this.settings.width * (this.doc.w / 1000);
    // Keep strokes legible when the plate is fitted into a small stage.
    const minScreen = 1.25;
    const scale = this.layout.scale || 1;
    return Math.max(base, minScreen / scale);
  }

  drawTravel(ctx, from, to) {
    if (!from || !to) return;
    const { scale } = this.layout;
    const theme = this.theme;
    ctx.save();
    ctx.strokeStyle = theme.live;
    ctx.globalAlpha = 0.26;
    ctx.lineWidth = Math.max(0.5, this.imageWidth() * 0.38);
    ctx.setLineDash([4 / scale, 4 / scale]);
    ctx.beginPath();
    ctx.moveTo(from[0], from[1]);
    ctx.lineTo(to[0], to[1]);
    ctx.stroke();
    ctx.restore();
  }

  strokePath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }

  commitNext() {
    if (!this.doc) return;
    const i = this.commitCount;
    if (i >= this.doc.strokes.length) return;
    const s = this.doc.strokes[i];
    const { dpr, layout } = this;
    this.cctx.setTransform(
      dpr * layout.scale, 0, 0, dpr * layout.scale,
      dpr * layout.ox, dpr * layout.oy
    );
    if (this.settings.travel && this.commitEnd) {
      this.drawTravel(this.cctx, this.commitEnd, s[0]);
    }
    this.cctx.strokeStyle = this.settings.ink;
    this.cctx.lineWidth = this.imageWidth();
    this.cctx.lineCap = "round";
    this.cctx.lineJoin = "round";
    this.strokePath(this.cctx, s);
    this.commitEnd = s[s.length - 1];
    this.commitCount++;
  }

  rebuildTo(index) {
    if (!this.doc) return;
    this.cctx.setTransform(1, 0, 0, 1, 0, 0);
    this.cctx.clearRect(0, 0, this.devW, this.devH);
    this.drawBase(this.cctx);
    this.commitCount = 0;
    this.commitEnd = null;
    let guard = 0;
    while (this.commitCount < index && guard++ < this.doc.strokes.length + 4) {
      this.commitNext();
    }
  }

  drawLiveStroke(ctx, index, local) {
    const s = this.doc.strokes[index];
    if (!s || s.length < 2) return null;
    const { dpr, layout } = this;
    ctx.setTransform(
      dpr * layout.scale, 0, 0, dpr * layout.scale,
      dpr * layout.ox, dpr * layout.oy
    );
    ctx.strokeStyle = this.theme.live;
    ctx.lineWidth = this.imageWidth() * 1.03;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    ctx.moveTo(s[0][0], s[0][1]);
    let acc = 0;
    let point = s[0];
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1];
      const b = s[i];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + seg >= local) {
        const t = seg > 0 ? (local - acc) / seg : 0;
        point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        ctx.lineTo(point[0], point[1]);
        break;
      }
      acc += seg;
      ctx.lineTo(b[0], b[1]);
      point = b;
    }
    ctx.stroke();
    return point;
  }

  drawPen(ctx, point) {
    if (!point) return;
    const [sx, sy] = this.toScreen(point);
    const { dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const color = this.theme.pen;

    if (this.settings.glow) {
      const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, 22);
      halo.addColorStop(0, rgba(this.theme.pen, 0.32));
      halo.addColorStop(0.45, rgba(this.theme.pen, 0.11));
      halo.addColorStop(1, rgba(this.theme.pen, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, 7.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  render(progress) {
    if (this.syncSize()) {
      this.baseDirty = true;
      this.commitCount = 0;
      this.commitEnd = null;
    }
    this.progress = Math.max(0, Math.min(1, progress));
    this.computeLayout();

    if (!this.doc || !this.doc.strokes.length) {
      this.cctx.setTransform(1, 0, 0, 1, 0, 0);
      this.cctx.clearRect(0, 0, this.devW, this.devH);
      this.drawBase(this.cctx);
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.devW, this.devH);
      ctx.drawImage(this.commit, 0, 0);
      return;
    }

    const pos = this.doc.positionAt(this.progress);

    if (this.baseDirty) {
      this.rebuildTo(pos.index);
      this.baseDirty = false;
    } else if (pos.index < this.commitCount) {
      this.rebuildTo(pos.index);
    } else {
      let guard = 0;
      while (this.commitCount < pos.index && guard++ < this.doc.strokes.length + 2) {
        this.commitNext();
      }
    }

    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.devW, this.devH);
    ctx.drawImage(this.commit, 0, 0);

    if (this.progress < 1 && pos.index < this.doc.strokes.length) {
      const s = this.doc.strokes[pos.index];
      if (s && s.length > 1) {
        if (this.settings.travel && this.commitEnd && pos.local < 0.01) {
          // travel is already committed for previous stroke; show hop to the current one
          ctx.setTransform(
            this.dpr, 0, 0, this.dpr, 0, 0
          );
          const from = this.toScreen(this.commitEnd);
          const to = this.toScreen(s[0]);
          ctx.save();
          ctx.strokeStyle = this.theme.live;
          ctx.globalAlpha = 0.22;
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 4]);
          ctx.beginPath();
          ctx.moveTo(from[0], from[1]);
          ctx.lineTo(to[0], to[1]);
          ctx.stroke();
          ctx.restore();
        }
        const point = this.drawLiveStroke(ctx, pos.index, pos.local);
        if (point) this.drawPen(ctx, point);
      }
    }
  }

  seek(progress) {
    this.render(progress);
  }
}
