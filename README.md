# KISEKI — Trace Atelier

**KISEKI** (軌跡 — *locus, trace*) is a local-first image-to-line atelier. Drop in a plate, choose how the image should be read, and watch a pen plot it live. Export clean vector paths for plotters, print, animation, or further drawing.

**Live:** https://kiseki.surge.sh  
**Source:** https://github.com/Avdh512/kiseki

Built from scratch in **vanilla JavaScript** with Canvas 2D. No framework, no build step, no server-side processing, no uploads.

---

## Run it

```bash
cd kiseki
python -m http.server 4173
```

Open **http://127.0.0.1:4173**.

Or double-click **`start.cmd`** on Windows (requires Python on PATH). Any static file server works — the app is just HTML, CSS and ES modules.

> The Google Fonts are loaded from a CDN. Without a connection the app falls back to the system serif / mono stack and remains fully functional.

---

## What it does

| Area | Behaviour |
| --- | --- |
| **Source** | Upload PNG/JPG/WebP/GIF/AVIF/BMP (max 30 MB) or start from one of four procedural plates: Botanica, Fuji, Moon, Terrain. |
| **Edges** | Canny edge detection — Gaussian blur → Sobel → non-max suppression → hysteresis → skeleton trail extraction. Best for line art, logos, portraits and high-contrast photos. |
| **Contours** | Marching-squares iso-lines across tonal bands. Best for maps, gradients, product shots and terrain. |
| **Stipple** | Jittered, gradient-following tonal dashes. Best for photographic shading on a light ground. |
| **Style** | Three surfaces (Sumi, Rice, Indigo), six inks plus a custom colour, stroke weight, pen glow and pen-travel overlay. |
| **Playback** | Live plotting with play/pause, restart, loop, scrub, 0.5×–4× speed and a persistent timeline. |
| **Export** | SVG with the current surface and ink, 2× PNG, and JSON stroke data (ordered paths, timing and plot metadata). |

### Live controls

- **Detail** — edge sensitivity, contour band count, or stipple density depending on the mode.
- **Smoothing** — RDP simplification plus Chaikin curve refinement.
- **Min. stroke** — drops micro-fragments; raise it for cleaner, calmer drawings.
- **Invert tone** — traces light subjects on dark grounds (contours / stipple).
- **Ghost reference** — shows the source beneath the line work.

### Keyboard

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `R` | Replay |
| `L` | Toggle loop |
| `E` | Export dialog |
| `1`–`4` | Speed 0.5× / 1× / 2× / 4× |
| `?` | Field notes |
| `Esc` | Close dialog |

---

## How the tracing works

1. **Load** — the image is fitted to a working canvas (max 1100 px on the long edge) on a white ground.
2. **Read** — grayscale conversion, Gaussian smoothing, and one of three extraction strategies:
   - **Canny**: Sobel gradients, non-maximum suppression with correct screen-space diagonal handling, then double-threshold hysteresis for connected edges.
   - **Marching squares**: interpolated iso-lines at tonal levels, chained into open and closed paths.
   - **Stipple**: a jittered tonal grid with edge-weighted acceptance and gradient-aligned dashes.
3. **Trace** — 8-connected skeleton trails are walked with a direction-aware neighbour choice, so strokes continue through crossings instead of stopping at every junction.
4. **Simplify** — Ramer–Douglas–Peucker, optional Chaikin subdivision, and short-stroke filtering.
5. **Order** — strokes are sorted on a Hilbert curve and then flipped end-for-end to reduce pen-up travel.
6. **Plot** — committed strokes are cached to an offscreen canvas; only the active stroke, travel hop and pen head are redrawn each frame. Scrubbing rebuilds the cache on demand.

Complex plates are capped at **24,000 strokes / 400,000 points** so playback remains fluid. The app reports when a cap is applied.

---

## Project layout

```
kiseki/
├── index.html          App shell, dialogs, icon sprite
├── start.cmd           Windows launcher (Python static server)
├── deploy.cmd          One-command Surge deployment
├── css/
│   └── styles.css      NEO-MIRAI editorial design system
└── js/
    ├── main.js         State, playback, UI, persistence, uploads
    ├── tracer.js       Settings → ordered stroke document
    ├── imaging.js      Blur, Sobel, Canny, thinning, contours, geometry
    ├── renderer.js     Incremental canvas plotter + themes
    ├── samples.js      Four procedural source plates
    └── export.js       SVG / PNG / JSON writers
```

---

## Deploy

KISEKI is a static site, so any static host works.

**Surge** (configured for `kiseki.surge.sh`):

```bash
npx surge . kiseki.surge.sh
```

or double-click **`deploy.cmd`**. The Surge account must be logged in (`npx surge login`).

**GitHub Pages** also works: serve the repository root from the `main` branch; there is no build step.

---

## Privacy

Images are read with the browser `FileReader`/`createImageBitmap` APIs and processed entirely in memory. There is no upload endpoint, analytics call, account, or cloud step. Preferences (surface, ink, detail, speed, last plate) are stored in `localStorage` and can be cleared from the browser.

## Browser support

Modern Chromium, Firefox and Safari with ES modules, Canvas 2D, `ResizeObserver`, `dialog`, and `createImageBitmap`. If `createImageBitmap` is unavailable, uploads fall back to an `<img>` decode path.

## Notes on the sample plates

The four plates are generated procedurally at runtime (no bundled photography). Botanica and Fuji are designed as high-contrast line art for the edge tracer; Terrain demonstrates contour extraction; Moon demonstrates stipple. Clicking a plate applies its recommended method, surface and ink, then replays the plot.
