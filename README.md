<div align="center">

# Oresme

**Animated explanatory scenes, defined as data.**

[![npm](https://img.shields.io/npm/v/oresme?color=ff7a29)](https://www.npmjs.com/package/oresme)
[![CI](https://github.com/MarchettiDev/oresme/actions/workflows/ci.yml/badge.svg)](https://github.com/MarchettiDev/oresme/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![zero dependencies](https://img.shields.io/badge/runtime%20deps-0-brightgreen)](package.json)

[Español](README.es.md) · [Scene format](docs/formato-escena.md) · [Design rules](docs/reglas-de-dise%C3%B1o.md)

</div>

---

Oresme is a rendering engine and a visual studio for building the chalkboard
animations that carry a demonstration: a function that draws itself while you
drag its slope, an integral filling with rectangles until it matches the exact
area, an algorithm discarding half the problem each round.

Nothing is animated by hand. You describe **what** happens and **in what
order**; the engine resolves time.

```json
{
  "id": "my-scene",
  "title": "The line",
  "w": 1280, "h": 720,
  "params": [{ "name": "m", "label": "slope", "min": -3, "max": 3, "value": 1 }],
  "frames": { "g": { "at": [150, 96], "w": 980, "h": 470, "x": [-6, 6], "y": [-6, 6] } },
  "steps": [
    { "kind": "axes", "frame": "g", "grid": true, "numbers": true },
    { "kind": "plot", "frame": "g", "fn": "m*x", "color": "accent", "label": "y = ${m|1}·x" }
  ]
}
```

That, with a slider next to it, is already a lesson on slope.

## Why "Oresme"?

Nicole Oresme, Paris, around 1350. To explain how a quantity changes over time
he did something nobody had done before: **he drew it**. Time on one axis,
intensity on the other, and he shaded the figure underneath — his *latitude of
forms*. With that drawing he proved the mean speed theorem: the area under the
curve was the answer.

He invented the graph of a function some three hundred years before Descartes,
for the same reason this tool exists — some ideas only click once you watch
them move.

---

## What it was built for

Oresme was built for a specific job: to support lectures and demonstrations in
**mathematical analysis** with material that explains itself, without relying
on a whiteboard or animating frame by frame.

- **Teach a class or give a talk.** Full-screen presenter mode, block-by-block
  advance with the arrow keys, and speaker notes the audience never sees.
- **Reason live.** Scene parameters are sliders: changing a slope, the base of
  a logarithm, or the number of rectangles in a Riemann sum reshapes the figure
  instantly — no re-export, no reload.
- **Demonstrate, not just illustrate.** Real coordinate systems, sampled
  curves, tangents computed by finite differences, area under the curve. The
  engine understands mathematics; it doesn't merely draw lines.
- **Publish the result.** Every scene exports to WebM video, PNG, or vector
  SVG, in any aspect ratio — ready for a slide deck, a paper, or a video.

## Quick start

### The studio

```bash
pnpm install
pnpm dev
```

Opens at `http://localhost:5173`. No backend, no account, no database:
everything runs in the browser and your scenes live in `localStorage`.

```bash
pnpm build      # typecheck + production bundle
pnpm test       # 58 tests covering the engine and the bundled gallery
pnpm typecheck  # types only
```

### The engine, as a package

The engine ships separately from the studio. It has **zero runtime
dependencies** and no framework: give it a `<canvas>` and it draws.

```bash
npm install oresme     # or: pnpm add oresme
```

```ts
import { renderScene, CanvasSurface, containTransform, buildTimeline } from "oresme";

const scene = {
  id: "sine", title: "Sine", w: 1280, h: 720,
  frames: { g: { at: [140, 120], w: 1000, h: 480, x: [-6.5, 6.5], y: [-2, 2] } },
  steps: [
    { kind: "axes", frame: "g", grid: true, numbers: true },
    { kind: "plot", frame: "g", fn: "sin(x)", color: "accent", label: "sin(x)" },
  ],
};

const ctx = document.querySelector("canvas").getContext("2d");
const transform = containTransform(scene.w, scene.h, ctx.canvas.width, ctx.canvas.height);
const surface = new CanvasSurface(ctx, transform, {
  sans: "Inter, sans-serif",
  mono: "ui-monospace, monospace",
});

renderScene(surface, scene, 2.5);            // draw the frame at t = 2.5s
buildTimeline(scene).total;                  // total duration, in seconds
```

Also exported: `exportSVG` and `exportPNG` for stills, `recordWebM` for video,
`auditScene` for the layout audit, `encodeScene`/`decodeScene` for shareable
URLs, and `validateScene` for checking untrusted scene JSON.

## The core idea

The engine is a **pure function of time**:

```ts
renderScene(surface, scene, t);   // same t → same frame, always
```

There is no hidden state between frames. That single design decision buys, for
free:

- **exact scrubbing** — dragging the timeline evaluates `t`, it doesn't rewind
  an animation;
- **frame-accurate recording** — video renders off-screen at final resolution
  rather than capturing the screen;
- **vector export** — the same drawing code feeds a `<canvas>` or an SVG;
- **real tests** — you can assert things about a specific frame without opening
  a browser.

Drawing goes through a minimal `Surface` interface with three implementations:
canvas (preview and video), SVG (vector plates), and one that paints nothing
and instead **records geometry** — the foundation of the layout audit.

## Concepts

**Scene** — an object with a size, a theme, parameters, coordinate systems, and
a list of steps.

**Step** — one drawing unit with its own duration. Steps chain one after
another by default; with `"parallel": true`, a step starts alongside the
previous one.

**Frame** — a rectangle of the canvas carrying its own mathematical coordinate
system (`x: [-6, 6]`, `y: [-6, 6]`, Y pointing up, as in any function graph).
Steps that declare a `frame` work in domain units, not pixels.

**Parameter** — a slider. Its name becomes a variable available in every
expression in the scene.

**Expression** — any numeric field accepts a string: `"2*m + 1"`, `"0.42*x^2"`,
`"log(x, b)"`. A purpose-built parser evaluates them — no `eval` — with the
usual mathematical functions. Text interpolates them with `${expr}` or
`${expr|2}` to fix the number of decimals.

**`clear`** — the canvas **accumulates**: whatever is drawn stays until
something removes it. `clear` is the only way to take ink off, either the whole
canvas or just the steps carrying a given `tag`.

## Available steps

| Step        | What it does |
|-------------|--------------|
| `axes`      | Axes for a frame, with ticks, numbers, and a grid |
| `plot`      | Curve `y = f(x)`, drawn progressively |
| `area`      | Area under a curve between two bounds |
| `riemann`   | Riemann rectangles (left, right, or midpoint) |
| `tangent`   | Tangent line at a point, with slope and characteristic triangle |
| `path`      | Polyline, optionally smoothed or closed |
| `arrow`     | Straight or curved arrow, with a label |
| `text`      | Text with fade-in, line breaks, max width, and an optional backing chip |
| `dot`       | Point that pops in, with a label and guides to the axes |
| `pulse`     | Pulsing ring to draw attention to something already drawn |
| `box`       | Rounded box with a centered label |
| `highlight` | Soft rectangle to call out a region |
| `bracket`   | Measurement brace between two points |
| `wait`      | Narrative pause |
| `clear`     | Fades drawn content away, all of it or by tag |

Full field reference in [`docs/formato-escena.md`](docs/formato-escena.md).

## Layout audit

Oresme ships an auditor that measures the actual drawing and reports
overlapping elements.

This is not a minor detail. In this kind of graphic the costliest mistake is
almost never a bug — it's an arrow sitting on top of a label, invisible in a
small preview and ruinous on a projector. The auditor evaluates the **end of
each block**, where everything drawn so far piles up, and compares real
bounding boxes using the browser's own font metrics instead of trusting the
eye:

- text against text → error;
- text over a stroke → warning, unless it declares a backing chip, which exists
  precisely for that;
- anything falling outside the canvas → error.

In the studio it lives in the **Revisión** tab, with an inspector that draws
the boxes over the canvas. In the repository it is an automated test: **a
gallery scene with overlaps does not pass CI**.

The design rules this discipline produced are written down in
[`docs/reglas-de-diseño.md`](docs/reglas-de-dise%C3%B1o.md).

## Keyboard shortcuts

| Key | Action |
|-----|--------|
| `Space` | Play / pause |
| `← →` | Step 0.1 s |
| `Shift + ← →` | Previous / next block |
| `Home` `End` | Jump to start / end |
| `R` | Restart |
| `F` | Presenter mode |
| `I` | Box inspector |
| `G` `P` `S` | Record video · export PNG · export SVG |
| `C` | Copy shareable link |
| `1`–`4` | Aspect ratio |
| `?` | Help |

In presenter mode: `→` advances one block, `←` goes back, `S` toggles speaker
notes, `B` blanks the screen, `Esc` exits.

## Sharing a scene

**Compartir** compresses the scene and encodes it into the URL hash. The link
opens in any browser with the scene already loaded: no server, no account,
nothing uploaded. Larger scenes can travel as a `.json` export instead.

## Repository layout

```
src/
  oresme/            engine: no dependencies, no React
    types.ts           scene format
    expr.ts            expression parser (tokenizer + Pratt)
    timeline.ts        distributes steps over time
    renderer.ts        draws each step
    surface.ts         canvas · SVG · geometry recorder
    layout.ts          collision audit
    export.ts          PNG, SVG, and WebM
    share.ts           scene ⇄ URL
  scenes/            bundled gallery (mathematics, algorithms, systems)
  components/        the studio (React)
```

The engine does not know React exists — `src/oresme` drops into any project
with a `<canvas>`.

## Accessibility

Every action has a keyboard shortcut and the timeline is a `slider` navigable
with arrow keys. The interface offers light and dark themes, and the canvas has
four — including a high-contrast one. With `prefers-reduced-motion` active,
looping animations are disabled.

## Publishing to GitHub Pages

A workflow is ready to go. To enable it: **Settings → Pages → Source: GitHub
Actions**, then run *Publicar en GitHub Pages* from the Actions tab. The build
reads `ORESME_BASE` so paths carry the `/<repository>/` prefix.

## License

MIT — see [LICENSE](LICENSE).
