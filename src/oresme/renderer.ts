import { ease, clamp01 } from "./easing";
import { compile, interpolate, num, formatNumber } from "./expr";
import { arrowHead, partial, roundedRect, sampleQuad, smoothPath } from "./geometry";
import type { Surface, TextStyle } from "./surface";
import { getTheme, resolveColor, withAlpha, type Theme } from "./theme";
import { buildTimeline, visibilityAt, type Timeline } from "./timeline";
import type { Env, Frame, Num, Pt, Scene, Step, Vec } from "./types";

export interface RenderOptions {
  /** Sobrescribe el tema de la escena. */
  theme?: Theme;
  /** Valores de los parámetros (sliders). */
  params?: Env;
  /** Línea de tiempo ya calculada (evita recalcular por frame). */
  timeline?: Timeline;
  /** Sin animaciones cíclicas: respeta `prefers-reduced-motion`. */
  reducedMotion?: boolean;
  /**
   * Omite el fondo, para pegar el resultado sobre otra cosa. No toca el color
   * de fondo del tema: los chips lo siguen necesitando para tapar los trazos
   * que quedan debajo del texto.
   */
  transparent?: boolean;
}

/** Mapea coordenadas de un frame (dominio matemático) a píxeles del lienzo. */
export interface Mapper {
  toPx(p: Vec): Vec;
  px(x: number): number;
  py(y: number): number;
  /** Inverso: píxeles → dominio. */
  toUnits(p: Vec): Vec;
  frame: Frame | null;
}

const IDENTITY_MAPPER: Mapper = {
  toPx: (p) => p,
  px: (x) => x,
  py: (y) => y,
  toUnits: (p) => p,
  frame: null,
};

export function mapperFor(frame: Frame | undefined): Mapper {
  if (!frame) return IDENTITY_MAPPER;
  const [x0, x1] = frame.x;
  const [y0, y1] = frame.y;
  const sx = frame.w / (x1 - x0);
  const sy = frame.h / (y1 - y0);
  const px = (x: number) => frame.at[0] + (x - x0) * sx;
  const py = (y: number) => frame.at[1] + frame.h - (y - y0) * sy;
  return {
    px,
    py,
    toPx: (p) => [px(p[0]), py(p[1])],
    toUnits: (p) => [x0 + (p[0] - frame.at[0]) / sx, y0 + (frame.at[1] + frame.h - p[1]) / sy],
    frame,
  };
}

interface Ctx {
  s: Surface;
  theme: Theme;
  env: Env;
  scene: Scene;
  p: number;
  e: number;
  alpha: number;
  local: number;
  map: Mapper;
  reducedMotion: boolean;
}

const pt = (p: Pt, env: Env, map: Mapper): Vec => map.toPx([num(p[0], env), num(p[1], env)]);

const n = (v: Num | undefined, env: Env, fallback = 0) => num(v, env, fallback);

/**
 * Dibuja el frame de la escena correspondiente al segundo `t`.
 * Función pura: mismo `t` → mismo resultado, sin estado entre llamadas.
 */
export function renderScene(surface: Surface, scene: Scene, t: number, options: RenderOptions = {}): void {
  const theme = options.theme ?? getTheme(scene.theme);
  const timeline = options.timeline ?? buildTimeline(scene);
  const env: Env = { t, ...defaultParams(scene), ...(options.params ?? {}) };

  surface.background(options.transparent ? "none" : theme.colors.bg);

  for (const ts of timeline.steps) {
    const vis = visibilityAt(ts, t);
    if (!vis) continue;
    const step = ts.step;
    if (step.kind === "wait" || step.kind === "clear") continue;
    surface.setStep(ts.id);
    const ctx: Ctx = {
      s: surface,
      theme,
      env,
      scene,
      p: vis.p,
      e: ease(step.ease, vis.p),
      alpha: vis.alpha,
      local: vis.local,
      map: mapperFor(step.frame ? scene.frames?.[step.frame] : undefined),
      reducedMotion: options.reducedMotion ?? false,
    };
    drawStep(step, ctx);
  }
  surface.setStep(null);
}

export function defaultParams(scene: Scene): Env {
  const env: Env = {};
  for (const p of scene.params ?? []) env[p.name] = p.value;
  return env;
}

function drawStep(step: Step, c: Ctx): void {
  const color = resolveColor(step.color, c.theme);
  switch (step.kind) {
    case "axes":
      return drawAxes(step, c, color);
    case "plot":
      return drawPlot(step, c, color);
    case "area":
      return drawArea(step, c, color);
    case "riemann":
      return drawRiemann(step, c, color);
    case "tangent":
      return drawTangent(step, c, color);
    case "path":
      return drawPath(step, c, color);
    case "arrow":
      return drawArrow(step, c, color);
    case "text":
      return drawText(step, c, color);
    case "dot":
      return drawDot(step, c, color);
    case "pulse":
      return drawPulse(step, c, color);
    case "box":
      return drawBox(step, c, color);
    case "highlight":
      return drawHighlight(step, c, color);
    case "bracket":
      return drawBracket(step, c, color);
    default:
      return;
  }
}

// ── Ejes y grilla ──────────────────────────────────────────────────────────

function drawAxes(step: Extract<Step, { kind: "axes" }>, c: Ctx, color: string): void {
  const frame = c.scene.frames?.[step.frame];
  if (!frame) return;
  const { e, alpha, s, map, theme } = c;
  const [x0, x1] = frame.x;
  const [y0, y1] = frame.y;
  // El eje se apoya en el cero si está dentro del rango; si no, en el borde.
  const ay = map.py(Math.min(y1, Math.max(y0, 0)));
  const ax = map.px(Math.min(x1, Math.max(x0, 0)));

  if (step.grid) {
    const gridAlpha = alpha * 0.35 * e;
    for (const gx of ticks(x0, x1, step.xTick)) {
      s.polyline([[map.px(gx), map.py(y0)], [map.px(gx), map.py(y1)]], {
        color: theme.colors.muted,
        width: 1,
        alpha: gridAlpha,
      });
    }
    for (const gy of ticks(y0, y1, step.yTick)) {
      s.polyline([[map.px(x0), map.py(gy)], [map.px(x1), map.py(gy)]], {
        color: theme.colors.muted,
        width: 1,
        alpha: gridAlpha,
      });
    }
  }

  const xEnd = map.px(x0 + (x1 - x0) * e);
  const yEnd = map.py(y0 + (y1 - y0) * e);
  s.polyline([[map.px(x0), ay], [xEnd, ay]], { color, width: 2.5, alpha });
  s.polyline([[ax, map.py(y0)], [ax, yEnd]], { color, width: 2.5, alpha });

  if (e > 0.95) {
    s.polygon(arrowHead([map.px(x0), ay], [map.px(x1), ay], 11), { fill: color, alpha });
    s.polygon(arrowHead([ax, map.py(y0)], [ax, map.py(y1)], 11), { fill: color, alpha });
  }

  const fade = clamp01((c.p - 0.6) / 0.4) * alpha;
  if (fade <= 0) return;

  if (step.xTick || step.numbers) {
    for (const gx of ticks(x0, x1, step.xTick)) {
      if (Math.abs(gx) < 1e-9) continue;
      const px = map.px(gx);
      s.polyline([[px, ay - 5], [px, ay + 5]], { color: theme.colors.muted, width: 1.5, alpha: fade });
      if (step.numbers)
        s.text(formatNumber(gx), [px, ay + 26], {
          size: 16,
          color: theme.colors.muted,
          align: "center",
          mono: true,
          alpha: fade,
        });
    }
    for (const gy of ticks(y0, y1, step.yTick)) {
      if (Math.abs(gy) < 1e-9) continue;
      const py = map.py(gy);
      s.polyline([[ax - 5, py], [ax + 5, py]], { color: theme.colors.muted, width: 1.5, alpha: fade });
      if (step.numbers)
        s.text(formatNumber(gy), [ax - 12, py + 5], {
          size: 16,
          color: theme.colors.muted,
          align: "right",
          mono: true,
          alpha: fade,
        });
    }
  }

  if (step.xLabel)
    s.text(step.xLabel, [map.px(x1) + 16, ay + 6], {
      size: 20,
      color: theme.colors.muted,
      align: "left",
      alpha: fade,
    });
  if (step.yLabel)
    s.text(step.yLabel, [ax + 14, map.py(y1) - 14], {
      size: 20,
      color: theme.colors.muted,
      align: "left",
      alpha: fade,
    });
}

/** Ticks "redondos" dentro de un rango; `stepSize` 0/undefined = automático. */
export function ticks(min: number, max: number, stepSize?: number): number[] {
  const span = max - min;
  if (span <= 0) return [];
  let d = stepSize && stepSize > 0 ? stepSize : niceStep(span / 8);
  if (span / d > 200) d = span / 200;
  const out: number[] = [];
  const start = Math.ceil(min / d) * d;
  for (let v = start; v <= max + d * 1e-6; v += d) out.push(Math.abs(v) < d * 1e-6 ? 0 : v);
  return out;
}

function niceStep(raw: number): number {
  const exp = Math.floor(Math.log10(raw));
  const base = Math.pow(10, exp);
  const f = raw / base;
  const mult = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return mult * base;
}

// ── Funciones ──────────────────────────────────────────────────────────────

/**
 * Muestrea y = f(x) en segmentos continuos dentro del frame. Corta donde la
 * función es no finita o se sale del rango: así una asíntota no dibuja una
 * línea vertical falsa que cruza todo el gráfico.
 */
function sampleFn(fnSrc: string, from: number, to: number, samples: number, c: Ctx): Vec[][] {
  const frame = c.map.frame;
  const fn = compile(fnSrc);
  const [y0, y1] = frame ? frame.y : [-Infinity, Infinity];
  const pad = frame ? (y1 - y0) * 0.08 : 0;
  const segments: Vec[][] = [];
  let current: Vec[] = [];
  for (let i = 0; i <= samples; i++) {
    const x = from + ((to - from) * i) / samples;
    const y = fn({ ...c.env, x });
    const ok = Number.isFinite(y) && y >= y0 - pad && y <= y1 + pad;
    if (!ok) {
      if (current.length > 1) segments.push(current);
      current = [];
      continue;
    }
    current.push(c.map.toPx([x, Math.min(y1 + pad, Math.max(y0 - pad, y))]));
  }
  if (current.length > 1) segments.push(current);
  return segments;
}

/** Aplica el progreso de trazado a un conjunto de segmentos. */
function partialSegments(segments: Vec[][], f: number): Vec[][] {
  if (f >= 1) return segments;
  const lengths = segments.map((seg) =>
    seg.reduce((acc, p, i) => (i === 0 ? 0 : acc + Math.hypot(p[0] - seg[i - 1][0], p[1] - seg[i - 1][1])), 0),
  );
  const total = lengths.reduce((a, b) => a + b, 0);
  let budget = total * f;
  const out: Vec[][] = [];
  for (let i = 0; i < segments.length; i++) {
    if (budget <= 0) break;
    if (budget >= lengths[i]) {
      out.push(segments[i]);
      budget -= lengths[i];
    } else {
      out.push(partial(segments[i], budget / lengths[i]));
      budget = 0;
    }
  }
  return out;
}

/**
 * Coloca una etiqueta al lado de un punto sin salirse del lienzo: si no entra
 * a la derecha se va a la izquierda, y si pisa el borde de arriba baja. Es la
 * diferencia entre una lámina prolija y una con texto cortado.
 */
function placeLabel(
  c: Ctx,
  text: string,
  anchor: Vec,
  style: TextStyle,
  gap = 12,
): { at: Vec; align: "left" | "right" } {
  const width = c.s.measure(text, style);
  const margin = 14;
  let align: "left" | "right" = "left";
  let x = anchor[0] + gap;
  if (x + width > c.scene.w - margin) {
    align = "right";
    x = anchor[0] - gap;
    if (x - width < margin) {
      align = "left";
      x = margin;
    }
  }
  let y = anchor[1] - 10;
  if (y - style.size < margin) y = anchor[1] + style.size + 12;
  if (y > c.scene.h - margin) y = c.scene.h - margin;
  return { at: [x, y], align };
}

function drawPlot(step: Extract<Step, { kind: "plot" }>, c: Ctx, color: string): void {
  const frame = c.map.frame;
  const from = n(step.domain?.[0], c.env, frame ? frame.x[0] : 0);
  const to = n(step.domain?.[1], c.env, frame ? frame.x[1] : 1);
  const segments = sampleFn(step.fn, from, to, step.samples ?? 240, c);
  const drawn = partialSegments(segments, c.e);
  for (const seg of drawn) {
    c.s.polyline(seg, {
      color,
      width: step.width ?? 3,
      alpha: c.alpha,
      dash: step.dashed ? [10, 9] : undefined,
    });
  }
  if (step.label && c.e > 0.75) {
    const last = drawn[drawn.length - 1];
    let anchor = last?.[last.length - 1];
    // `labelAt` permite separar etiquetas de curvas que terminan en el mismo
    // borde: sin esto, dos funciones vecinas se pisan siempre.
    if (step.labelAt !== undefined && frame) {
      const fn = compile(step.fn);
      const lx = n(step.labelAt, c.env);
      const ly = fn({ ...c.env, x: lx });
      if (Number.isFinite(ly)) anchor = c.map.toPx([lx, ly]);
    }
    if (anchor) {
      const style: TextStyle = {
        size: 19,
        color,
        alpha: c.alpha * clamp01((c.e - 0.75) / 0.25),
      };
      const text = interpolate(step.label, c.env);
      const { at, align } = placeLabel(c, text, anchor, style);
      chipText(c, text, at, { ...style, align });
    }
  }
}

function drawArea(step: Extract<Step, { kind: "area" }>, c: Ctx, color: string): void {
  const frame = c.map.frame;
  if (!frame) return;
  const from = n(step.from, c.env);
  const to = from + (n(step.to, c.env) - from) * c.e;
  const segments = sampleFn(step.fn, from, to, 160, c);
  const baseY = c.map.py(Math.min(frame.y[1], Math.max(frame.y[0], 0)));
  for (const seg of segments) {
    if (seg.length < 2) continue;
    const poly: Vec[] = [[seg[0][0], baseY], ...seg, [seg[seg.length - 1][0], baseY]];
    c.s.polygon(poly, { fill: withAlpha(color, step.opacity ?? 0.22), alpha: c.alpha });
  }
  if (step.label && c.e > 0.6) {
    const mid = (from + to) / 2;
    chipText(c, interpolate(step.label, c.env), [c.map.px(mid), baseY - 22], {
      size: 20,
      color,
      align: "center",
      alpha: c.alpha,
    });
  }
}

function drawRiemann(step: Extract<Step, { kind: "riemann" }>, c: Ctx, color: string): void {
  const frame = c.map.frame;
  if (!frame) return;
  const fn = compile(step.fn);
  const from = n(step.from, c.env);
  const to = n(step.to, c.env);
  const count = Math.max(1, Math.round(n(step.n, c.env, 8)));
  const dx = (to - from) / count;
  const baseY = c.map.py(Math.min(frame.y[1], Math.max(frame.y[0], 0)));
  const shown = Math.ceil(count * c.e);
  let total = 0;
  for (let i = 0; i < count; i++) {
    const left = from + i * dx;
    const sampleX = step.mode === "right" ? left + dx : step.mode === "mid" ? left + dx / 2 : left;
    const y = fn({ ...c.env, x: sampleX });
    if (!Number.isFinite(y)) continue;
    total += y * dx;
    if (i >= shown) continue;
    const yTop = c.map.py(y);
    const xa = c.map.px(left);
    const xb = c.map.px(left + dx);
    c.s.polygon(
      [
        [xa, baseY],
        [xa, yTop],
        [xb, yTop],
        [xb, baseY],
      ],
      { fill: withAlpha(color, 0.2), stroke: { color, width: 1.5 }, alpha: c.alpha },
    );
  }
  if (step.label) {
    chipText(c, interpolate(step.label, { ...c.env, suma: total, n: count }), [
      c.map.px((from + to) / 2),
      baseY + 34,
    ], { size: 19, color, align: "center", alpha: c.alpha });
  }
}

function drawTangent(step: Extract<Step, { kind: "tangent" }>, c: Ctx, color: string): void {
  const frame = c.map.frame;
  if (!frame) return;
  const fn = compile(step.fn);
  const x = n(step.at, c.env);
  const span = frame.x[1] - frame.x[0];
  const h = span * 1e-4;
  const y = fn({ ...c.env, x });
  const slope = (fn({ ...c.env, x: x + h }) - fn({ ...c.env, x: x - h })) / (2 * h);
  if (!Number.isFinite(y) || !Number.isFinite(slope)) return;
  const len = n(step.len, c.env, span * 0.18) * c.e;
  const a: Vec = c.map.toPx([x - len, y - slope * len]);
  const b: Vec = c.map.toPx([x + len, y + slope * len]);
  c.s.polyline([a, b], { color, width: 2.5, alpha: c.alpha });
  c.s.circle(c.map.toPx([x, y]), 6, { fill: color, alpha: c.alpha });

  if (step.triangle && c.e > 0.5) {
    const p0 = c.map.toPx([x, y]);
    const p1 = c.map.toPx([x + len, y]);
    const p2 = c.map.toPx([x + len, y + slope * len]);
    const tri = c.alpha * clamp01((c.e - 0.5) / 0.5);
    c.s.polyline([p0, p1, p2], { color, width: 1.5, dash: [6, 6], alpha: tri * 0.9 });
  }
  if (step.showSlope && c.e > 0.6) {
    const style: TextStyle = { size: 19, color, mono: true, alpha: c.alpha };
    const text = `pendiente = ${formatNumber(slope)}`;
    const { at, align } = placeLabel(c, text, b, style, 14);
    chipText(c, text, at, { ...style, align });
  }
}

// ── Primitivas de diagrama ─────────────────────────────────────────────────

function drawPath(step: Extract<Step, { kind: "path" }>, c: Ctx, color: string): void {
  let points = step.points.map((p) => pt(p, c.env, c.map));
  if (step.smooth) points = smoothPath(points);
  if (step.closed && points.length > 2) points = [...points, points[0]];
  const drawn = partial(points, c.e);
  if (step.fill && c.e > 0.98) {
    c.s.polygon(points, { fill: resolveColor(step.fill, c.theme), alpha: c.alpha * 0.25 });
  }
  c.s.polyline(drawn, {
    color,
    width: step.width ?? 3,
    alpha: c.alpha,
    dash: step.dashed ? [10, 9] : undefined,
  });
}

function drawArrow(step: Extract<Step, { kind: "arrow" }>, c: Ctx, color: string): void {
  const from = pt(step.from, c.env, c.map);
  const to = pt(step.to, c.env, c.map);
  const points = step.ctrl ? sampleQuad(from, pt(step.ctrl, c.env, c.map), to, 40) : [from, to];
  const drawn = partial(points, c.e);
  c.s.polyline(drawn, {
    color,
    width: step.width ?? 2.5,
    alpha: c.alpha,
    dash: step.dashed ? [9, 8] : undefined,
  });
  if (c.e > 0.95 && drawn.length > 1) {
    c.s.polygon(arrowHead(drawn[drawn.length - 2], drawn[drawn.length - 1], 12), { fill: color, alpha: c.alpha });
    if (step.both) c.s.polygon(arrowHead(points[1], points[0], 12), { fill: color, alpha: c.alpha });
  }
  if (step.label && c.e > 0.55) {
    // Punto medio POR LONGITUD, no por índice: en una flecha recta el array
    // tiene dos puntos y el índice del medio caería justo en la punta.
    const half = partial(points, 0.5);
    const mid = half[half.length - 1] ?? points[0];
    const prev = half[Math.max(0, half.length - 2)] ?? points[0];
    // La etiqueta se aparta perpendicular al trazo: nunca queda encima.
    const ang = Math.atan2(mid[1] - prev[1], mid[0] - prev[0]);
    const off = 18;
    const at: Vec = [mid[0] - Math.sin(ang) * off, mid[1] + Math.cos(ang) * off + 6];
    chipText(c, interpolate(step.label, c.env), at, {
      size: 18,
      color,
      align: "center",
      mono: true,
      alpha: c.alpha * clamp01((c.e - 0.55) / 0.45),
    });
  }
}

/** Corta un texto en líneas que entren en `maxWidth`. */
function wrap(s: Surface, text: string, style: Pick<TextStyle, "size" | "mono" | "weight">, maxWidth?: number): string[] {
  const explicit = text.split("\n");
  if (!maxWidth) return explicit;
  const out: string[] = [];
  for (const paragraph of explicit) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && s.measure(candidate, style) > maxWidth) {
        out.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    out.push(line);
  }
  return out;
}

/**
 * Texto con chip de fondo opcional. El chip es la herramienta anti-colisión:
 * el lienzo acumula trazos, y un dato encima de una curva es ilegible sin él.
 */
function chipText(c: Ctx, text: string, at: Vec, style: TextStyle, force = false): void {
  const width = c.s.measure(text, style);
  const align = style.align ?? "center";
  const x = align === "left" ? at[0] : align === "right" ? at[0] - width : at[0] - width / 2;
  if (force || width > 0) {
    const padX = 7;
    const padY = 5;
    c.s.polygon(
      roundedRect(x - padX, at[1] - style.size * 0.82 - padY, width + padX * 2, style.size * 1.06 + padY * 2, 7),
      { fill: c.theme.colors.bg, alpha: (style.alpha ?? 1) * 0.82 },
    );
  }
  c.s.text(text, at, style);
}

function drawText(step: Extract<Step, { kind: "text" }>, c: Ctx, color: string): void {
  const at = pt(step.at, c.env, c.map);
  const size = step.size ?? 26;
  const style: TextStyle = {
    size,
    color,
    align: step.align ?? "center",
    mono: step.mono,
    weight: step.weight,
    alpha: c.alpha * c.e,
  };
  const lines = wrap(c.s, interpolate(step.text, c.env), style, step.maxWidth);
  const dy = (1 - c.e) * 10;
  const lh = c.s.lineHeight(size);
  lines.forEach((line, i) => {
    const target: Vec = [at[0], at[1] + dy + i * lh];
    if (step.chip) chipText(c, line, target, style);
    else c.s.text(line, target, style);
  });
}

function drawDot(step: Extract<Step, { kind: "dot" }>, c: Ctx, color: string): void {
  const at = pt(step.at, c.env, c.map);
  const r = (step.r ?? 8) * Math.max(0, ease("outBack", c.p));
  const accent = step.color ? color : c.theme.colors.accent;
  if (step.guides && c.map.frame) {
    const f = c.map.frame;
    const g = { color: c.theme.colors.muted, width: 1.5, dash: [6, 6], alpha: c.alpha * c.e * 0.8 };
    c.s.polyline([[c.map.px(f.x[0]), at[1]], at], g);
    c.s.polyline([at, [at[0], c.map.py(f.y[0])]], g);
  }
  c.s.circle(at, r, { fill: accent, alpha: c.alpha });
  if (step.label && c.p > 0.4) {
    const style: TextStyle = { size: 18, color: accent, align: "center", mono: true, alpha: c.alpha };
    const text = interpolate(step.label, c.env);
    const above = at[1] - (step.r ?? 8) - 14;
    // Si el punto está pegado al borde de arriba, la etiqueta pasa abajo.
    const y = above - style.size < 14 ? at[1] + (step.r ?? 8) + style.size + 8 : above;
    const half = c.s.measure(text, style) / 2;
    const x = Math.min(c.scene.w - 14 - half, Math.max(14 + half, at[0]));
    chipText(c, text, [x, Math.min(c.scene.h - 14, y)], style);
  }
}

function drawPulse(step: Extract<Step, { kind: "pulse" }>, c: Ctx, color: string): void {
  const at = pt(step.at, c.env, c.map);
  const base = step.r ?? 16;
  const accent = step.color ? color : c.theme.colors.accent;
  if (c.reducedMotion) {
    c.s.circle(at, base, { stroke: { color: accent, width: 2.5 }, alpha: c.alpha * 0.8 });
    return;
  }
  const period = Math.max(step.duration ?? 1.2, 0.6);
  for (const offset of [0, 0.5]) {
    const q = (c.local / period + offset) % 1;
    c.s.circle(at, base * (0.4 + q * 1.6), {
      stroke: { color: accent, width: 2.5 },
      alpha: c.alpha * (1 - q) * 0.75 * Math.min(1, c.p * 3),
    });
  }
}

function drawBox(step: Extract<Step, { kind: "box" }>, c: Ctx, color: string): void {
  const [x, y] = pt(step.at, c.env, c.map);
  const w = n(step.w, c.env, 100);
  const h = n(step.h, c.env, 60);
  const outline = roundedRect(x, y, w, h, step.radius ?? 14);
  if (step.fill) {
    c.s.polygon(outline, { fill: withAlpha(resolveColor(step.fill, c.theme), 0.14), alpha: c.alpha * c.e });
  }
  c.s.polyline(partial(outline, c.e), { color, width: 2.5, alpha: c.alpha });
  if (step.label && c.p > 0.45) {
    const size = 23;
    const style: TextStyle = {
      size,
      color,
      align: "center",
      alpha: c.alpha * clamp01((c.p - 0.45) / 0.55),
    };
    const lines = wrap(c.s, interpolate(step.label, c.env), style, w - 20);
    const lh = c.s.lineHeight(size);
    const top = y + h / 2 - ((lines.length - 1) * lh) / 2 + size * 0.34;
    lines.forEach((line, i) => c.s.text(line, [x + w / 2, top + i * lh], style));
  }
}

function drawHighlight(step: Extract<Step, { kind: "highlight" }>, c: Ctx, color: string): void {
  const [x, y] = pt(step.at, c.env, c.map);
  const w = n(step.w, c.env, 100) * (0.9 + 0.1 * c.e);
  const h = n(step.h, c.env, 60) * (0.9 + 0.1 * c.e);
  const accent = step.color ? color : c.theme.colors.accent;
  const outline = roundedRect(x, y, w, h, 12);
  c.s.polygon(outline, {
    fill: withAlpha(accent, 0.13),
    stroke: { color: withAlpha(accent, 0.6), width: 1.5 },
    alpha: c.alpha * c.e,
  });
  if (step.label) {
    chipText(c, interpolate(step.label, c.env), [x + w / 2, y - 12], {
      size: 18,
      color: accent,
      align: "center",
      alpha: c.alpha * c.e,
    });
  }
}

function drawBracket(step: Extract<Step, { kind: "bracket" }>, c: Ctx, color: string): void {
  const a = pt(step.from, c.env, c.map);
  const b = pt(step.to, c.env, c.map);
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const off = step.offset ?? 18;
  // Normal UNITARIA: las marcas de los extremos miden siempre lo mismo y
  // `offset: 0` (llave pegada al segmento) no divide por cero.
  const ux = -Math.sin(ang);
  const uy = Math.cos(ang);
  const a2: Vec = [a[0] + ux * off, a[1] + uy * off];
  const b2: Vec = [b[0] + ux * off, b[1] + uy * off];
  const tick = 7;
  const line = partial([a2, b2], c.e);
  c.s.polyline(line, { color, width: 2, alpha: c.alpha });
  c.s.polyline([[a2[0] - ux * tick, a2[1] - uy * tick], [a2[0] + ux * tick, a2[1] + uy * tick]], {
    color,
    width: 2,
    alpha: c.alpha,
  });
  if (c.e > 0.9)
    c.s.polyline([[b2[0] - ux * tick, b2[1] - uy * tick], [b2[0] + ux * tick, b2[1] + uy * tick]], {
      color,
      width: 2,
      alpha: c.alpha,
    });
  if (step.label && c.e > 0.6) {
    // La etiqueta se aparta un poco más que la llave, del mismo lado.
    const lead = off * 0.6 + Math.sign(off || 1) * 8;
    chipText(c, interpolate(step.label, c.env), [(a2[0] + b2[0]) / 2 + ux * lead, (a2[1] + b2[1]) / 2 + uy * lead + 6], {
      size: 18,
      color,
      align: "center",
      mono: true,
      alpha: c.alpha,
    });
  }
}
