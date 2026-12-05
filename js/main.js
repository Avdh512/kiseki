/* ───────────────────────────────────────────────────────────────
   main.js — KISEKI trace atelier controller
   ─────────────────────────────────────────────────────────────── */

import { SAMPLES, getSampleCanvas, getSampleThumb } from "./samples.js";
import { traceImage } from "./tracer.js";
import { PlotRenderer, THEMES } from "./renderer.js";
import { exportSvgFile, exportPngFile, exportJsonFile } from "./export.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const PREFS_KEY = "kiseki.prefs.v1";
const MAX_FILE = 30 * 1024 * 1024;

const DEFAULTS = {
  mode: "edges",
  detail: 55,
  smoothing: 55,
  minLength: 4,
  invert: false,
  bg: "paper",
  ink: "#211A13",
  width: 1.6,
  glow: true,
  travel: false,
  reference: false,
};

const state = {
  settings: { ...DEFAULTS },
  doc: null,
  sourceCanvas: null,
  sourceName: "Botanica plate",
  fileName: "Botanica plate",
  sampleId: "botanica",
  progress: 0,
  playing: false,
  busy: false,
  speed: 1,
  loop: true,
  lastTick: 0,
  completeAt: 0,
  raf: 0,
  token: 0,
  lastAria: -1,
  hintDismissed: false,
  hintTimer: 0,
  reducedMotion: false,
  inkAuto: true,
};

const el = {
  canvas: $("#stageCanvas"),
  stage: $("#stage"),
  stageShell: $("#stageShell"),
  stageName: $("#stageName"),
  stageDims: $("#stageDims"),
  stageMode: $("#stageMode"),
  plateNo: $("#plateNo"),
  strokeCount: $("#strokeCount"),
  livePill: $("#livePill"),
  liveLabel: $("#liveLabel"),
  scrub: $("#scrub"),
  timecode: $("#timecode"),
  play: $("#btnPlay"),
  restart: $("#btnRestart"),
  loop: $("#btnLoop"),
  speedBtns: $$(".speed-btn"),
  saveState: $("#saveState"),
  imgName: $("#imgName"),
  sourceMeta: $("#sourceMeta"),
  traceMeta: $("#traceMeta"),
  styleMeta: $("#styleMeta"),
  inkHex: $("#inkHex"),
  modeHelp: $("#modeHelp"),
  detailHelp: $("#detailHelp"),
  outDetail: $("#outDetail"),
  outSmooth: $("#outSmooth"),
  outMin: $("#outMin"),
  outWidth: $("#outWidth"),
  rowSmooth: $("#rowSmooth"),
  rowMin: $("#rowMin"),
  rowInvert: $("#rowInvert"),
  rangeDetail: $("#rangeDetail"),
  rangeSmooth: $("#rangeSmooth"),
  rangeMin: $("#rangeMin"),
  rangeWidth: $("#rangeWidth"),
  toggleInvert: $("#toggleInvert"),
  toggleGlow: $("#toggleGlow"),
  toggleTravel: $("#toggleTravel"),
  toggleReference: $("#toggleReference"),
  fileInput: $("#fileInput"),
  dropzone: $("#dropzone"),
  dropOverlay: $("#dropOverlay"),
  sampleGrid: $("#sampleGrid"),
  sampleHint: $("#sampleHint"),
  processing: $("#processing"),
  processingDetail: $("#processingDetail"),
  stageHint: $("#stageHint"),
  toast: $("#toast"),
  toastText: $("#toastText"),
  exportDialog: $("#exportDialog"),
  helpDialog: $("#helpDialog"),
  exportSummary: $("#exportSummary"),
  exportDims: $("#exportDims"),
  exportStrokes: $("#exportStrokes"),
  exportPts: $("#exportPts"),
  surfaceRow: $("#surfaceRow"),
  inkRow: $("#inkRow"),
  inkCustom: $("#inkCustom"),
};

const nf = new Intl.NumberFormat("en-US");
const nfCompact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const fmtCount = (n) => (n < 10000 ? nf.format(n) : nfCompact.format(n));

function isDefaultInk(color) {
  const c = String(color || "").toLowerCase();
  if (c === "#1b1713") return true;
  return Object.values(THEMES).some((t) => t.defaultInk.toLowerCase() === c);
}

const renderer = new PlotRenderer(el.canvas);
let retraceTimer = 0;
let saveTimer = 0;

/* ───────────────────────────── preferences ───────────────────── */

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function savePrefs() {
  try {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({
        settings: state.settings,
        speed: state.speed,
        loop: state.loop,
        lastSample: state.sampleId,
        hintDismissed: state.hintDismissed,
        inkAuto: state.inkAuto,
      })
    );
    el.saveState.textContent = "Saved";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      el.saveState.textContent = "Local";
    }, 1200);
  } catch {
    /* storage disabled — the studio still works */
  }
}

function savePrefsSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(savePrefs, 320);
}

/* ───────────────────────────── boot ──────────────────────────── */

async function boot() {
  const prefs = loadPrefs();
  const firstRun = !prefs;
  if (prefs?.settings) {
    state.settings = { ...DEFAULTS, ...prefs.settings };
  }
  if (typeof prefs?.inkAuto === "boolean") state.inkAuto = prefs.inkAuto;
  else state.inkAuto = isDefaultInk(state.settings.ink);
  if (typeof prefs?.speed === "number") state.speed = prefs.speed;
  if (typeof prefs?.loop === "boolean") state.loop = prefs.loop;
  if (typeof prefs?.hintDismissed === "boolean") state.hintDismissed = prefs.hintDismissed;

  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  state.reducedMotion = mq.matches;
  mq.addEventListener?.("change", (e) => {
    state.reducedMotion = e.matches;
    if (e.matches && state.playing) pausePlayback();
  });

  renderer.setStyle(stylePatch());
  syncAllUI();
  bindControls();
  bindDialogs();
  bindKeyboard();
  bindDrop();
  el.stageHint.classList.add("is-hidden");

  try {
    await document.fonts.ready;
  } catch {
    /* fallback fonts are fine */
  }

  buildSampleCards();

  const last = SAMPLES.some((s) => s.id === prefs?.lastSample) ? prefs.lastSample : "botanica";
  await loadSample(last, { preset: firstRun, autoplay: true, overlay: true });
}

/* ───────────────────────────── sample cards ──────────────────── */

function buildSampleCards() {
  const frag = document.createDocumentFragment();
  SAMPLES.forEach((sample, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sample-card";
    btn.dataset.sample = sample.id;
    btn.setAttribute("aria-label", `${sample.name} sample — ${sample.tag}`);
    btn.setAttribute("aria-pressed", "false");

    const img = document.createElement("img");
    img.alt = "";
    img.width = 320;
    img.height = 320;
    img.src = getSampleThumb(sample.id, 320);

    const num = document.createElement("span");
    num.className = "sample-index";
    num.textContent = String(index + 1).padStart(2, "0");

    const jp = document.createElement("span");
    jp.className = "sample-jp";
    jp.textContent = sample.jp || "";
    jp.setAttribute("aria-hidden", "true");

    const body = document.createElement("span");
    body.className = "sample-card-body";
    const name = document.createElement("span");
    name.className = "sample-name";
    name.textContent = sample.name;
    const tag = document.createElement("span");
    tag.className = "sample-tag";
    tag.textContent = sample.tag;
    body.append(name, tag);

    btn.append(img, num, jp, body);
    btn.addEventListener("click", () => {
      loadSample(sample.id, { preset: true, autoplay: true });
    });
    frag.append(btn);
  });
  el.sampleGrid.append(frag);
}

function markActiveSample() {
  $$(".sample-card", el.sampleGrid).forEach((card) => {
    const active = card.dataset.sample === state.sampleId;
    card.classList.toggle("is-active", active);
    card.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

async function loadSample(id, { preset = false, autoplay = true, overlay = false } = {}) {
  const def = SAMPLES.find((s) => s.id === id) || SAMPLES[0];
  state.sampleId = def.id;

  if (preset) {
    const p = def.preset || {};
    Object.assign(state.settings, {
      mode: def.mode,
      detail: p.detail ?? state.settings.detail,
      smoothing: p.smoothing ?? state.settings.smoothing,
      minLength: p.minLength ?? state.settings.minLength,
      invert: false,
      bg: p.bg ?? state.settings.bg,
      ink: p.ink ?? state.settings.ink,
    });
    state.inkAuto = true;
    syncAllUI();
  }

  state.sourceCanvas = getSampleCanvas(def.id);
  state.sourceName = `${def.name} plate`;
  state.fileName = `${def.name} plate`;
  state.progress = 0;
  markActiveSample();
  savePrefsSoon();
  await retrace({ autoplay, resetProgress: true, overlay });
  if (preset) {
    toast(`${def.name} · ${modeLabel(def.mode)} preset`);
  }
}

/* ───────────────────────────── image loading ─────────────────── */

async function loadFile(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    toast("That file is not an image");
    return;
  }
  if (file.size > MAX_FILE) {
    toast("Image is larger than 30 MB");
    return;
  }

  showProcessing(true, "Preparing image…");
  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    try {
      const { img, url } = await loadImageElement(file);
      bitmap = img;
      bitmap.__revoke = url;
    } catch {
      showProcessing(false);
      toast("Could not read that image");
      return;
    }
  }

  const canvas = rasterize(bitmap);
  if (bitmap.close) bitmap.close();
  if (bitmap.__revoke) URL.revokeObjectURL(bitmap.__revoke);

  if (!canvas) {
    showProcessing(false);
    toast("Image is too small to trace");
    return;
  }

  state.sampleId = null;
  state.sourceCanvas = canvas;
  state.sourceName = file.name.replace(/\.[^.]+$/, "").trim() || "Uploaded image";
  state.fileName = state.sourceName;
  state.progress = 0;
  markActiveSample();
  await retrace({ autoplay: true, resetProgress: true, overlay: true });
  toast(`Loaded ${state.sourceName}`);
}

function rasterize(bitmap) {
  const W = bitmap.width || bitmap.naturalWidth;
  const H = bitmap.height || bitmap.naturalHeight;
  if (!W || !H) return null;

  const longest = Math.max(W, H);
  let scale = Math.min(1, 1100 / longest);
  if (longest * scale < 680) scale = Math.min(6, 680 / longest);
  const w = Math.max(1, Math.round(W * scale));
  const h = Math.max(1, Math.round(H * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  return canvas;
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode failed"));
    };
    img.src = url;
  });
}

/* ───────────────────────────── tracing ───────────────────────── */

function scheduleRetrace() {
  clearTimeout(retraceTimer);
  retraceTimer = setTimeout(() => {
    retrace({ autoplay: false, resetProgress: false });
  }, 150);
}

async function retrace({ autoplay = false, resetProgress = false, overlay = false } = {}) {
  if (!state.sourceCanvas) return;
  const token = ++state.token;
  const prevProgress = state.progress;
  const wasPlaying = state.playing;

  pausePlayback();
  state.busy = true;
  updateLiveState();
  if (overlay) showProcessing(true, phaseCopy());
  await nextPaint();
  if (token !== state.token) return;

  let doc;
  const started = performance.now();
  try {
    doc = traceImage(state.sourceCanvas, state.settings);
  } catch (err) {
    console.error(err);
    state.busy = false;
    showProcessing(false);
    updateLiveState();
    toast("The tracer hit a snag on this image");
    return;
  }
  if (token !== state.token) return;

  doc.source = state.sourceCanvas;
  doc.elapsed = performance.now() - started;
  state.doc = doc;
  state.busy = false;
  showProcessing(false);

  state.progress = resetProgress ? 0 : Math.min(prevProgress, 1);
  renderer.setStyle(stylePatch());
  renderer.setDoc(doc);
  renderer.render(state.progress);

  updateDocUI();
  updateLiveState();
  updateHud();

  const shouldPlay = (autoplay || wasPlaying) && !state.reducedMotion;
  if (state.reducedMotion && resetProgress) {
    state.progress = 1;
    renderer.render(1);
    updateHud();
  } else if (shouldPlay) {
    if (state.progress >= 0.999) {
      state.progress = 0;
      renderer.invalidate();
      renderer.render(0);
    }
    play();
  } else {
    updateHud();
  }

  if (state.progress === 0 && !state.hintDismissed) showHint();
  savePrefsSoon();
  if (doc.stats.capped) {
    setTimeout(() => toast("Plate is dense — detail capped for fluid playback"), 700);
  }
}

function phaseCopy() {
  if (state.settings.mode === "contours") return "Sampling tonal contours…";
  if (state.settings.mode === "stipple") return "Building tonal dashes…";
  return "Extracting edge skeletons…";
}

function nextPaint() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  });
}

function showProcessing(show, detail) {
  if (detail) el.processingDetail.textContent = detail;
  el.processing.hidden = !show;
  el.stageShell.setAttribute("aria-busy", show ? "true" : "false");
}

/* ───────────────────────────── playback ──────────────────────── */

function tick(now) {
  if (!state.playing) return;
  const doc = state.doc;
  if (!doc || doc.totalLength <= 0) {
    pausePlayback();
    return;
  }

  if (state.progress >= 1) {
    if (!state.completeAt) state.completeAt = now;
    if (state.loop) {
      if (now - state.completeAt > 1000) {
        state.progress = 0;
        state.completeAt = 0;
        renderer.invalidate();
        renderer.render(0);
        updateHud();
      }
    } else if (now - state.completeAt > 140) {
      pausePlayback();
      return;
    }
  } else {
    const dt = Math.min(0.08, (now - state.lastTick) / 1000);
    state.lastTick = now;
    const advance = (dt * state.speed) / doc.duration;
    state.progress = Math.min(1, state.progress + advance);
    if (state.progress >= 1) state.completeAt = now;
    renderer.render(state.progress);
    updateHud();
  }

  state.raf = requestAnimationFrame(tick);
}

function play() {
  if (!state.doc || state.busy) return;
  if (state.progress >= 0.999) {
    state.progress = 0;
    state.completeAt = 0;
    renderer.invalidate();
    renderer.render(0);
  }
  state.playing = true;
  state.completeAt = 0;
  state.lastTick = performance.now();
  cancelAnimationFrame(state.raf);
  el.stageHint.classList.remove("is-hidden");
  if (!state.hintDismissed) {
    clearTimeout(state.hintTimer);
    state.hintTimer = setTimeout(() => {
      el.stageHint.classList.add("is-hidden");
      state.hintDismissed = true;
      savePrefsSoon();
    }, 9000);
  }
  updateLiveState();
  updateHud();
  state.raf = requestAnimationFrame(tick);
}

function pausePlayback() {
  state.playing = false;
  cancelAnimationFrame(state.raf);
  state.raf = 0;
  updateLiveState();
  updateHud();
}

function restart() {
  if (!state.doc || state.busy) return;
  pausePlayback();
  state.progress = 0;
  state.completeAt = 0;
  renderer.invalidate();
  renderer.render(0);
  updateHud();
  play();
}

function seekTo(progress) {
  if (!state.doc) return;
  pausePlayback();
  state.progress = Math.max(0, Math.min(1, progress));
  state.completeAt = 0;
  renderer.render(state.progress);
  updateHud();
}

function setSpeed(speed) {
  state.speed = speed;
  syncSpeedUI();
  savePrefsSoon();
  updateHud();
}

function toggleLoop() {
  state.loop = !state.loop;
  syncLoopUI();
  savePrefsSoon();
  toast(state.loop ? "Loop on" : "Loop off");
}

function togglePlay() {
  if (!state.doc || state.busy) return;
  if (state.playing) pausePlayback();
  else play();
}

/* ───────────────────────────── UI sync ───────────────────────── */

function stylePatch() {
  return {
    bg: state.settings.bg,
    ink: state.settings.ink,
    width: state.settings.width,
    glow: state.settings.glow,
    travel: state.settings.travel,
    reference: state.settings.reference,
  };
}

function modeLabel(mode = state.settings.mode) {
  return mode === "contours" ? "Contours" : mode === "stipple" ? "Stipple" : "Edges";
}

function plateNumber() {
  const idx = SAMPLES.findIndex((s) => s.id === state.sampleId);
  return idx >= 0 ? String(idx + 1).padStart(2, "0") : "05";
}

function detailLabel() {
  if (state.settings.mode === "contours") {
    return `${Math.round(2 + (state.settings.detail / 100) * 8)} levels`;
  }
  return String(state.settings.detail);
}

function syncAllUI() {
  syncGeometryUI();
  syncStyleUI();
  syncSpeedUI();
  syncLoopUI();
  updateLiveState();
}

function syncGeometryUI() {
  const s = state.settings;
  $$(".mode-btn").forEach((b) => {
    const active = b.dataset.mode === s.mode;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-pressed", active ? "true" : "false");
  });

  setRange(el.rangeDetail, s.detail);
  setRange(el.rangeSmooth, s.smoothing);
  setRange(el.rangeMin, s.minLength);
  el.outDetail.textContent = detailLabel();
  el.outSmooth.textContent = String(s.smoothing);
  el.outMin.textContent = `${s.minLength} px`;

  el.toggleInvert.checked = s.invert;
  el.rowSmooth.hidden = s.mode !== "edges";
  el.rowMin.hidden = s.mode !== "edges";
  el.rowInvert.hidden = s.mode === "edges";

  if (s.mode === "contours") {
    el.modeHelp.textContent = "Reads tonal bands as nested iso-lines — maps, gradients, product shots.";
    el.detailHelp.textContent = "More bands capture softer tonal transitions.";
  } else if (s.mode === "stipple") {
    el.modeHelp.textContent = "Gradient-following dashes build shadow and form — photos and complex shading.";
    el.detailHelp.textContent = "Higher density resolves finer shading.";
  } else {
    el.modeHelp.textContent = "Follows contrast boundaries — best for line art, logos and photos.";
    el.detailHelp.textContent = "Higher sensitivity finds finer edges and more strokes.";
  }

  el.traceMeta.textContent = modeLabel();
  el.stageMode.textContent = modeLabel();
  el.styleMeta.textContent = styleName(s.bg);
}

function syncStyleUI() {
  const s = state.settings;
  $$(".surface", el.surfaceRow).forEach((b) => {
    const active = b.dataset.bg === s.bg;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-pressed", active ? "true" : "false");
  });

  const ink = s.ink.toLowerCase();
  let matched = false;
  $$(".ink", el.inkRow).forEach((b) => {
    const active = b.dataset.color.toLowerCase() === ink;
    matched = matched || active;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-pressed", active ? "true" : "false");
  });
  el.inkHex.textContent = s.ink.toUpperCase();
  el.inkCustom.value = /^#[0-9a-f]{6}$/i.test(s.ink) ? s.ink : "#211A13";

  setRange(el.rangeWidth, s.width);
  el.outWidth.textContent = `${s.width.toFixed(1)} px`;
  el.toggleGlow.checked = s.glow;
  el.toggleTravel.checked = s.travel;
  el.toggleReference.checked = s.reference;
  el.styleMeta.textContent = styleName(s.bg);
}

function syncSpeedUI() {
  el.speedBtns.forEach((b) => {
    const active = Number(b.dataset.speed) === state.speed;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function syncLoopUI() {
  el.loop.classList.toggle("is-on", state.loop);
  el.loop.setAttribute("aria-pressed", state.loop ? "true" : "false");
}

function updateLiveState() {
  const pill = el.livePill;
  pill.classList.remove("is-live", "is-busy", "is-complete");

  let label = "Ready";
  if (state.busy) {
    label = "Tracing";
    pill.classList.add("is-busy");
  } else if (state.playing) {
    label = "Playing";
    pill.classList.add("is-live");
  } else if (state.progress >= 0.999 && state.doc) {
    label = "Complete";
    pill.classList.add("is-complete");
  } else if (state.progress > 0.001 && state.doc) {
    label = "Paused";
  }
  el.liveLabel.textContent = label;

  const playing = state.playing;
  const use = el.play.querySelector("use");
  use.setAttribute("href", playing ? "#i-pause" : "#i-play");
  el.play.setAttribute("aria-label", playing ? "Pause trace" : "Play trace");
  el.play.setAttribute("title", playing ? "Pause (Space)" : "Play (Space)");

  el.stageShell.setAttribute("aria-busy", state.busy ? "true" : "false");
  if (!playing) el.stageHint.classList.add("is-hidden");
  else if (!state.hintDismissed) el.stageHint.classList.remove("is-hidden");
}

function updateDocUI() {
  const doc = state.doc;
  if (!doc) return;

  el.stageName.textContent = state.sourceName;
  el.stageName.title = state.sourceName;
  el.stageDims.textContent = `${doc.w} × ${doc.h}`;
  el.stageMode.textContent = modeLabel();
  el.plateNo.textContent = plateNumber();
  el.imgName.textContent = `${fmtCount(doc.stats.strokes)} strokes`;

  const capped = doc.stats.capped ? " · capped" : "";
  el.sourceMeta.textContent =
    `${doc.w}×${doc.h} · ${fmtCount(doc.stats.strokes)} strokes · ${fmtCount(doc.stats.points)} pts${capped}`;

  el.exportDims.textContent = `${doc.w} × ${doc.h} px`;
  el.exportStrokes.textContent = `${nf.format(doc.stats.strokes)} strokes`;
  el.exportPts.textContent = `${nf.format(doc.stats.points)} points`;
  el.exportSummary.textContent =
    `${nf.format(doc.stats.strokes)} strokes · ${nf.format(doc.stats.points)} points · ` +
    `${(doc.duration / state.speed).toFixed(1)}s at ${state.speed}×`;

  updateHud();
}

function updateHud() {
  const doc = state.doc;
  if (!doc) return;
  const duration = doc.duration / state.speed;
  const done = Math.min(doc.stats.strokes, renderer.commitCount);
  el.strokeCount.textContent = `${fmtCount(done)} / ${fmtCount(doc.stats.strokes)}`;
  el.timecode.innerHTML = `${(state.progress * duration).toFixed(1)}s <span>/</span> ${duration.toFixed(1)}s`;
  el.scrub.value = String(Math.round(state.progress * 1000));
  el.scrub.style.setProperty("--p", `${(state.progress * 100).toFixed(2)}%`);
  el.exportSummary.textContent =
    `${nf.format(doc.stats.strokes)} strokes · ${nf.format(doc.stats.points)} points · ` +
    `${duration.toFixed(1)}s at ${state.speed}×`;

  const pct = Math.round(state.progress * 100);
  if (pct !== state.lastAria) {
    state.lastAria = pct;
    el.canvas.setAttribute(
      "aria-label",
      `Live tracing preview of ${state.sourceName}: ${doc.stats.strokes} strokes, ${pct} percent drawn.`
    );
  }
  updateLiveState();
}

function setRange(input, value) {
  input.value = String(value);
  const min = Number(input.min) || 0;
  const max = Number(input.max) || 100;
  const p = ((Number(value) - min) / (max - min)) * 100;
  input.style.setProperty("--p", `${Math.max(0, Math.min(100, p))}%`);
}

function showHint() {
  if (state.hintDismissed) return;
  el.stageHint.classList.remove("is-hidden");
  clearTimeout(state.hintTimer);
  state.hintTimer = setTimeout(() => {
    el.stageHint.classList.add("is-hidden");
    state.hintDismissed = true;
    savePrefsSoon();
  }, 9000);
}

/* ───────────────────────────── controls ──────────────────────── */

function bindControls() {
  el.play.addEventListener("click", togglePlay);
  el.restart.addEventListener("click", restart);
  el.loop.addEventListener("click", toggleLoop);

  el.speedBtns.forEach((btn) => {
    btn.addEventListener("click", () => setSpeed(Number(btn.dataset.speed)));
  });

  el.scrub.addEventListener("input", () => {
    seekTo(Number(el.scrub.value) / 1000);
  });
  el.scrub.addEventListener("pointerdown", () => {
    if (state.playing) pausePlayback();
  });

  el.rangeDetail.addEventListener("input", () => {
    state.settings.detail = Number(el.rangeDetail.value);
    el.outDetail.textContent = detailLabel();
    setRange(el.rangeDetail, state.settings.detail);
    scheduleRetrace();
    savePrefsSoon();
  });
  el.rangeSmooth.addEventListener("input", () => {
    state.settings.smoothing = Number(el.rangeSmooth.value);
    el.outSmooth.textContent = String(state.settings.smoothing);
    setRange(el.rangeSmooth, state.settings.smoothing);
    scheduleRetrace();
    savePrefsSoon();
  });
  el.rangeMin.addEventListener("input", () => {
    state.settings.minLength = Number(el.rangeMin.value);
    el.outMin.textContent = `${state.settings.minLength} px`;
    setRange(el.rangeMin, state.settings.minLength);
    scheduleRetrace();
    savePrefsSoon();
  });
  el.rangeWidth.addEventListener("input", () => {
    state.settings.width = Number(el.rangeWidth.value);
    el.outWidth.textContent = `${state.settings.width.toFixed(1)} px`;
    setRange(el.rangeWidth, state.settings.width);
    renderer.setStyle({ width: state.settings.width });
    savePrefsSoon();
  });

  $$(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.settings.mode === btn.dataset.mode) return;
      state.settings.mode = btn.dataset.mode;
      syncGeometryUI();
      savePrefsSoon();
      scheduleRetrace();
    });
  });

  el.toggleInvert.addEventListener("change", () => {
    state.settings.invert = el.toggleInvert.checked;
    savePrefsSoon();
    scheduleRetrace();
  });
  el.toggleGlow.addEventListener("change", () => {
    state.settings.glow = el.toggleGlow.checked;
    renderer.setStyle({ glow: state.settings.glow });
    savePrefsSoon();
  });
  el.toggleTravel.addEventListener("change", () => {
    state.settings.travel = el.toggleTravel.checked;
    renderer.setStyle({ travel: state.settings.travel });
    savePrefsSoon();
  });
  el.toggleReference.addEventListener("change", () => {
    state.settings.reference = el.toggleReference.checked;
    renderer.setStyle({ reference: state.settings.reference });
    savePrefsSoon();
  });

  el.surfaceRow.addEventListener("click", (e) => {
    const btn = e.target.closest(".surface");
    if (!btn) return;
    setSurface(btn.dataset.bg);
  });

  el.inkRow.addEventListener("click", (e) => {
    const btn = e.target.closest(".ink");
    if (!btn) return;
    setInk(btn.dataset.color);
  });

  el.inkCustom.addEventListener("input", () => {
    setInk(el.inkCustom.value, { custom: true });
  });
  el.inkCustom.addEventListener("change", savePrefsSoon);

  el.fileInput.addEventListener("change", () => {
    const file = el.fileInput.files?.[0];
    el.fileInput.value = "";
    if (file) loadFile(file);
  });

  el.dropzone.addEventListener("dragenter", () => el.dropzone.classList.add("is-drag"));
  el.dropzone.addEventListener("dragleave", () => el.dropzone.classList.remove("is-drag"));
  el.dropzone.addEventListener("drop", () => el.dropzone.classList.remove("is-drag"));

  $("#btnExportTop").addEventListener("click", openExportDialog);
  $("#btnExportSvg").addEventListener("click", () => doExport("svg"));
  $("#btnExportPng").addEventListener("click", () => doExport("png"));
  $("#btnExportJson").addEventListener("click", () => doExport("json"));
  $("#btnHelp").addEventListener("click", () => el.helpDialog.showModal());

  el.scrub.style.setProperty("--p", "0%");
}

function setSurface(bg) {
  if (!THEMES[bg]) return;
  state.settings.bg = bg;
  if (state.inkAuto) state.settings.ink = THEMES[bg].defaultInk;
  syncStyleUI();
  renderer.setStyle(stylePatch());
  savePrefsSoon();
  toast(`${styleName(bg)} surface`);
}

function setInk(color, { custom = false } = {}) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return;
  state.settings.ink = color.toUpperCase();
  state.inkAuto = false;
  syncStyleUI();
  renderer.setStyle({ ink: state.settings.ink });
  if (!custom) savePrefsSoon();
}

function styleName(bg) {
  return bg === "paper" ? "Rice" : bg === "blueprint" ? "Indigo" : "Sumi";
}

/* ───────────────────────────── dialogs / export ──────────────── */

function bindDialogs() {
  $$("dialog [data-close]").forEach((btn) => {
    btn.addEventListener("click", () => btn.closest("dialog").close());
  });
  $$("dialog").forEach((dialog) => {
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });
  });
  $$("[data-export]").forEach((btn) => {
    btn.addEventListener("click", () => {
      doExport(btn.dataset.export);
      el.exportDialog.close();
    });
  });
}

function openExportDialog() {
  if (!state.doc) {
    toast("Load an image first");
    return;
  }
  updateDocUI();
  el.exportDialog.showModal();
}

async function doExport(kind) {
  if (!state.doc) {
    toast("Load an image first");
    return;
  }
  const name = state.sourceName;
  try {
    if (kind === "svg") {
      exportSvgFile(state.doc, state.settings, name);
      toast("SVG downloaded");
    } else if (kind === "png") {
      toast("Rendering PNG…");
      await exportPngFile(state.doc, state.settings, name, 2);
      toast("PNG downloaded");
    } else if (kind === "json") {
      exportJsonFile(state.doc, state.settings, name);
      toast("Stroke data downloaded");
    }
  } catch (err) {
    console.error(err);
    toast("Export failed — try again");
  }
}

/* ───────────────────────────── keyboard / drop ───────────────── */

function bindKeyboard() {
  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    const tag = t?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t?.isContentEditable) return;
    if (document.querySelector("dialog[open]")) return;
    if (tag === "BUTTON" || tag === "A") {
      if (e.key !== "?") return;
    }

    if (e.key === " ") {
      e.preventDefault();
      togglePlay();
    } else if (e.key.toLowerCase() === "r") {
      e.preventDefault();
      restart();
    } else if (e.key.toLowerCase() === "l") {
      e.preventDefault();
      toggleLoop();
    } else if (e.key.toLowerCase() === "e") {
      e.preventDefault();
      openExportDialog();
    } else if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
      e.preventDefault();
      el.helpDialog.showModal();
    } else if (["1", "2", "3", "4"].includes(e.key)) {
      const speeds = [0.5, 1, 2, 4];
      setSpeed(speeds[Number(e.key) - 1]);
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.playing) pausePlayback();
  });
}

function bindDrop() {
  let depth = 0;
  const hasFiles = (e) =>
    Array.from(e.dataTransfer?.types || []).includes("Files");

  window.addEventListener("dragenter", (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth++;
    if (!state.busy) el.dropOverlay.hidden = false;
  });
  window.addEventListener("dragover", (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  });
  window.addEventListener("dragleave", (e) => {
    if (!hasFiles(e)) return;
    depth = Math.max(0, depth - 1);
    if (depth === 0) el.dropOverlay.hidden = true;
  });
  window.addEventListener("drop", (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    el.dropOverlay.hidden = true;
    const file = e.dataTransfer?.files?.[0];
    if (file) loadFile(file);
  });
}

/* ───────────────────────────── toast ─────────────────────────── */

let toastTimer = 0;
let toastOutTimer = 0;

function toast(message, ms = 3000) {
  clearTimeout(toastTimer);
  clearTimeout(toastOutTimer);
  el.toastText.textContent = message;
  el.toast.hidden = false;
  el.toast.classList.remove("is-out");
  toastTimer = setTimeout(() => {
    el.toast.classList.add("is-out");
    toastOutTimer = setTimeout(() => {
      el.toast.hidden = true;
      el.toast.classList.remove("is-out");
    }, 260);
  }, ms);
}

/* ───────────────────────────── go ─────────────────────────────── */

boot().catch((err) => {
  console.error(err);
  toast("KISEKI could not start");
});

