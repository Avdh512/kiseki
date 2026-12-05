<div align="center">

<h1>🖋 KISEKI <sub><code>軌跡</code></sub></h1>

<p><em>An image-to-line atelier that draws in front of you.</em><br>
Drop in a plate, choose how it should be read — <b>edges</b>, <b>contours</b> or <b>stipple</b> —<br>
and watch a pen trace it stroke by stroke on rice paper, sumi or indigo.<br>
Export clean vector paths for plotters, print, animation, or another hand. <strong>Entirely on your device.</strong></p>

<a href="https://kiseki.surge.sh">
  <img src="https://img.shields.io/badge/%E2%96%B6%20OPEN%20THE%20ATELIER-kiseki.surge.sh-C9973F?style=for-the-badge&logo=googlechrome&logoColor=white" height="40" alt="Open the atelier">
</a>
<a href="https://github.com/Avdh512/kiseki">
  <img src="https://img.shields.io/badge/SOURCE-GitHub-181717?style=for-the-badge&logo=github&logoColor=white" height="40" alt="Source">
</a>
<a href="#-privacy">
  <img src="https://img.shields.io/badge/100%25-LOCAL-2F4A44?style=for-the-badge&logo=shield&logoColor=white" height="40" alt="100% local">
</a>

<br>

<img src="https://readme-typing-svg.demolab.com?font=Chakra+Petch&weight=600&size=19&pause=1100&color=C9973F&center=true&vCenter=true&width=560&lines=edges+%C2%B7+contours+%C2%B7+stipple;rice+%C2%B7+sumi+%C2%B7+indigo;drop+a+plate+%C2%B7+watch+it+draw;export+SVG+%C2%B7+plot+it+for+real" alt="typing animation">

<br>

<img src="assets/demo.gif" width="660" alt="KISEKI tracing Utamaro's Naniwaya Okita stroke by stroke">

<br><br>

<a href="https://kiseki.surge.sh"><b>Live</b></a> &nbsp;·&nbsp; <a href="https://github.com/Avdh512/kiseki"><b>Source</b></a> &nbsp;·&nbsp; <a href="#-quick-start"><b>Quick start</b></a> &nbsp;·&nbsp; <a href="#-privacy"><b>Privacy</b></a>

<br><br>

![Local-first](https://img.shields.io/badge/local--first-100%25-2F4A44?style=for-the-badge) ![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen?style=for-the-badge) ![No build](https://img.shields.io/badge/no_build_step-orange?style=for-the-badge) ![Vanilla JS](https://img.shields.io/badge/vanilla-JS-f7df1e?style=for-the-badge&logo=javascript&logoColor=black) ![Canvas 2D](https://img.shields.io/badge/rendering-Canvas_2D-CF4E2B?style=for-the-badge) ![Stars](https://img.shields.io/github/stars/Avdh512/kiseki?style=for-the-badge&color=C9973F) ![Last commit](https://img.shields.io/github/last-commit/Avdh512/kiseki?style=for-the-badge)

</div>

---

<div align="center">

> **“Each line is a decision.”**<br>
> <sub>— KISEKI, on the stage</sub>

</div>

---

## ✨ What it does

| Area | Behaviour |
| --- | --- |
| **Source** | Upload PNG / JPG / WebP / GIF / AVIF / BMP (max 30 MB) or start from one of four procedural plates: Botanica, Fuji, Moon, Terrain. |
| **Edges** | Canny edge detection — Gaussian blur → Sobel → non-max suppression → hysteresis → skeleton trail extraction. Best for line art, logos, portraits and high-contrast photos. |
| **Contours** | Marching-squares iso-lines across tonal bands. Best for maps, gradients, product shots and terrain. |
| **Stipple** | Jittered, gradient-following tonal dashes. Best for photographic shading on a light ground. |
| **Style** | Three surfaces (Sumi, Rice, Indigo), six inks plus a custom colour, stroke weight, pen glow and a pen-travel overlay. |
| **Playback** | Live plotting with play/pause, restart, loop, scrub, 0.5×–4× speed and a persistent timeline. |
| **Export** | SVG with the current surface and ink, 2× PNG, and JSON stroke data — ordered paths, timing and plot metadata. |

### Live controls

- **Detail** — edge sensitivity, contour band count, or stipple density depending on the mode.
- **Smoothing** — RDP simplification plus Chaikin curve refinement.
- **Min. stroke** — drops micro-fragments; raise it for cleaner, calmer drawings.
- **Invert tone** — traces light subjects on dark grounds (contours / stipple).
- **Ghost reference** — shows the source beneath the line work.

---

## 🖼 One plate, three readings

<div align="center">

| &nbsp; | &nbsp; |
|:---:|:---:|
| <img src="assets/trace-edges.png" width="330" alt="Edges — Canny trace of the ukiyo-e beauty"><br>**Edges**<br><sub>Canny · 1,740 strokes · line and silhouette</sub> | <img src="assets/trace-contours.png" width="330" alt="Contours — marching squares trace of the ukiyo-e beauty"><br>**Contours**<br><sub>Marching squares · 707 strokes · tone as nested lines</sub> |
| <img src="assets/trace-stipple.png" width="330" alt="Stipple — tonal dash trace of the ukiyo-e beauty"><br>**Stipple**<br><sub>Tonal dashes · 6.6K strokes · shadow and form</sub> | <img src="assets/okita.jpg" width="330" alt="The source plate — Naniwaya Okita by Kitagawa Utamaro"><br>**The plate**<br><sub>Kitagawa Utamaro, Naniwaya Okita (c. 1793) — read three ways</sub> |

</div>

> Every reading is deterministic: the same plate, settings and seed produce the same document. Tune **Detail**, **Smoothing** and **Min. stroke** until the pen says what you meant.

---

## 🎮 Keyboard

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

## 🎨 Surfaces & inks

<div align="center">

| &nbsp; | Surface | Ground | Default ink | Mood |
|:---:|:---|:---:|:---:|:---|
| ![](https://img.shields.io/badge/-151B1A?style=flat-square) | **Sumi** | `#151B1A` | `#F1E4C8` | a dark studio, light strokes |
| ![](https://img.shields.io/badge/-F2E8D6?style=flat-square) | **Rice** ✦ *default* | `#F2E8D6` | `#211A13` | warm paper, sumi ink |
| ![](https://img.shields.io/badge/-0F1A2B?style=flat-square) | **Indigo** | `#0F1A2B` | `#EFE3CA` | blueprint, night drafting |

<br>

**Inks** &nbsp; ![](https://img.shields.io/badge/-211A13?style=flat-square) `Sumi` &nbsp; ![](https://img.shields.io/badge/-F1E4C8?style=flat-square) `Rice` &nbsp; ![](https://img.shields.io/badge/-C14428?style=flat-square) `Vermilion` &nbsp; ![](https://img.shields.io/badge/-C9973F?style=flat-square) `Gold` &nbsp; ![](https://img.shields.io/badge/-2F4A44?style=flat-square) `Pine` &nbsp; ![](https://img.shields.io/badge/-2B3A63?style=flat-square) `Indigo` &nbsp; ![](https://img.shields.io/badge/-E9E2D0?style=flat-square) `Custom`

</div>

---

## 🧠 Under the hood

1. **Load** — the image is fitted to a working canvas (max 1100 px on the long edge) on a white ground.
2. **Read** — grayscale conversion, Gaussian smoothing, and one of three extraction strategies:
   - **Canny**: Sobel gradients, non-maximum suppression with correct screen-space diagonal handling, then double-threshold hysteresis for connected edges.
   - **Marching squares**: interpolated iso-lines at tonal levels, chained into open and closed paths.
   - **Stipple**: a jittered tonal grid with edge-weighted acceptance and gradient-aligned dashes.
3. **Trace** — 8-connected skeleton trails are walked with a direction-aware neighbour choice, so strokes continue through crossings instead of stopping at every junction.
4. **Simplify** — Ramer–Douglas–Peucker, optional Chaikin subdivision, and short-stroke filtering.
5. **Order** — strokes are sorted on a Hilbert curve and then flipped end-for-end to reduce pen-up travel.
6. **Plot** — committed strokes are cached to an offscreen canvas; only the active stroke, travel hop and pen head are redrawn each frame. Scrubbing rebuilds the cache on demand.

```mermaid
flowchart LR
  A[🖼 plate] --> B[read<br/>edges · contours · stipple]
  B --> C[trace<br/>8-connected trails]
  C --> D[simplify<br/>RDP + Chaikin]
  D --> E[order<br/>Hilbert + flips]
  E --> F[plot<br/>incremental canvas]
  F --> G[export<br/>SVG · PNG · JSON]
  style A fill:#f2e8d6,stroke:#c9973f,color:#211a13
  style B fill:#f8efdd,stroke:#2f4a44,color:#211a13
  style C fill:#f8efdd,stroke:#2f4a44,color:#211a13
  style D fill:#f8efdd,stroke:#2f4a44,color:#211a13
  style E fill:#f8efdd,stroke:#c14428,color:#211a13
  style F fill:#f8efdd,stroke:#c14428,color:#211a13
  style G fill:#15201e,stroke:#c9973f,color:#f1e4c8
```

Complex plates are capped at **24,000 strokes / 400,000 points** so playback remains fluid. The app reports when a cap is applied.

---

## 🚀 Quick start

```bash
git clone https://github.com/Avdh512/kiseki.git
cd kiseki
python -m http.server 4173
```

Open **http://127.0.0.1:4173**.

Or double-click **`start.cmd`** on Windows (requires Python on PATH). Any static file server works — the app is just HTML, CSS and ES modules.

> The Google Fonts are loaded from a CDN. Without a connection the app falls back to the system serif / mono stack and remains fully functional.

## 🌍 Deploy

Live at **[kiseki.surge.sh](https://kiseki.surge.sh)**.

KISEKI is a static site, so any static host works.

**Surge** (configured for `kiseki.surge.sh`):

```bash
npx surge . kiseki.surge.sh
```

or double-click **`deploy.cmd`**. The Surge account must be logged in (`npx surge login`).

**GitHub Pages** also works: serve the repository root from the `main` branch; there is no build step.

---

## 🔒 Privacy

Images are read with the browser `FileReader` / `createImageBitmap` APIs and processed entirely in memory. There is no upload endpoint, analytics call, account, or cloud step. Preferences (surface, ink, detail, speed, last plate) are stored in `localStorage` and can be cleared from the browser.

## Browser support

Modern Chromium, Firefox and Safari with ES modules, Canvas 2D, `ResizeObserver`, `dialog`, and `createImageBitmap`. If `createImageBitmap` is unavailable, uploads fall back to an `<img>` decode path.

## Notes on the sample plates

The four plates are generated procedurally at runtime (no bundled photography). Botanica and Fuji are designed as high-contrast line art for the edge tracer; Terrain demonstrates contour extraction; Moon demonstrates stipple. Clicking a plate applies its recommended method, surface and ink, then replays the plot.

---

<div align="center">

**Demo plate** — Kitagawa Utamaro, *Naniwaya Okita* (c. 1793), public domain, via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Utamaro_Naniwaya_Okita.JPG)

**Type** — [Chakra Petch](https://fonts.google.com/specimen/Chakra+Petch) · [Zen Old Mincho](https://fonts.google.com/specimen/Zen+Old+Mincho) · [Azeret Mono](https://fonts.google.com/specimen/Azeret+Mono)

<br>

**Made with care by [Avdh512](https://github.com/Avdh512)**

<br>

<a href="https://opencode.ai"><img src="https://img.shields.io/badge/Built_with-OpenCode-111111?style=for-the-badge&logo=terminal&logoColor=white" alt="OpenCode"></a>
<a href="https://deepseek.com"><img src="https://img.shields.io/badge/Model-DeepSeek_V4.1_Flash_1017_(high)-4D6BFE?style=for-the-badge&logo=openai&logoColor=white" alt="DeepSeek V4.1 Flash 1017"></a>

<br><br>

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:C9973F,100:CF4E2B&height=90&section=footer" width="100%" alt="footer">

<sub>⭐ If a line landed, star the repo — it draws faster that way.</sub>

</div>
