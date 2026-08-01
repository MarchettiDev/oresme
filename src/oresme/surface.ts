import type { Vec } from "./types";

/**
 * Superficie de dibujo: la capa fina que separa "qué dibujo" de "dónde".
 *
 * El renderer emite siempre en coordenadas de ESCENA; cada implementación se
 * encarga del transform. Con esto la misma escena sale por canvas (preview y
 * grabación), por SVG (láminas y slides vectoriales) y por una superficie que
 * no dibuja nada sino que registra geometría (auditoría de layout y tests).
 */

export interface StrokeStyle {
  color: string;
  width?: number;
  dash?: number[];
  alpha?: number;
}

export interface TextStyle {
  size: number;
  color: string;
  align?: "left" | "center" | "right";
  mono?: boolean;
  weight?: number;
  alpha?: number;
}

export interface ShapeStyle {
  fill?: string;
  stroke?: StrokeStyle;
  alpha?: number;
}

export interface Surface {
  /** Marca a qué paso pertenece lo que sigue (auditoría / debug). */
  setStep(id: string | null): void;
  background(color: string): void;
  polyline(points: Vec[], style: StrokeStyle): void;
  polygon(points: Vec[], style: ShapeStyle): void;
  circle(center: Vec, r: number, style: ShapeStyle): void;
  text(line: string, at: Vec, style: TextStyle): void;
  measure(line: string, style: Pick<TextStyle, "size" | "mono" | "weight">): number;
  /** Alto de línea recomendado para un tamaño de fuente. */
  lineHeight(size: number): number;
}

export interface Transform {
  scale: number;
  dx: number;
  dy: number;
}

export const IDENTITY: Transform = { scale: 1, dx: 0, dy: 0 };

/**
 * Transform "contain": encaja un lienzo lógico w×h dentro de un viewport,
 * centrado y con margen relativo. Misma política en todos los aspectos.
 */
export function containTransform(
  sceneW: number,
  sceneH: number,
  viewW: number,
  viewH: number,
  margin = 0.05,
): Transform {
  const scale = Math.min((viewW * (1 - margin * 2)) / sceneW, (viewH * (1 - margin * 2)) / sceneH);
  return {
    scale,
    dx: (viewW - sceneW * scale) / 2,
    dy: (viewH - sceneH * scale) / 2,
  };
}

const fontOf = (s: Pick<TextStyle, "size" | "mono" | "weight">, sans: string, mono: string) =>
  `${s.weight ?? (s.mono ? 400 : 600)} ${s.size}px ${s.mono ? mono : sans}`;

export interface SurfaceFonts {
  sans: string;
  mono: string;
}

export const DEFAULT_FONTS: SurfaceFonts = {
  sans: "Inter, ui-sans-serif, system-ui, sans-serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
};

/** Función que devuelve el ancho en píxeles de una línea de texto. */
export type Measurer = (line: string, style: Pick<TextStyle, "size" | "mono" | "weight">) => number;

/** Superficie sobre Canvas 2D. */
export class CanvasSurface implements Surface {
  constructor(
    private ctx: CanvasRenderingContext2D,
    private tf: Transform,
    private fonts: SurfaceFonts,
  ) {}

  setStep(): void {
    /* el canvas no necesita marcas */
  }

  background(color: string): void {
    const { ctx } = this;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }

  private p(v: Vec): Vec {
    return [v[0] * this.tf.scale + this.tf.dx, v[1] * this.tf.scale + this.tf.dy];
  }

  private trace(points: Vec[]): void {
    const { ctx } = this;
    ctx.beginPath();
    points.forEach((pt, i) => {
      const [x, y] = this.p(pt);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
  }

  polyline(points: Vec[], style: StrokeStyle): void {
    if (points.length < 2) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = style.alpha ?? 1;
    ctx.strokeStyle = style.color;
    ctx.lineWidth = (style.width ?? 2.5) * this.tf.scale;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (style.dash) ctx.setLineDash(style.dash.map((d) => d * this.tf.scale));
    this.trace(points);
    ctx.stroke();
    ctx.restore();
  }

  polygon(points: Vec[], style: ShapeStyle): void {
    if (points.length < 3) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = style.alpha ?? 1;
    this.trace(points);
    ctx.closePath();
    if (style.fill) {
      ctx.fillStyle = style.fill;
      ctx.fill();
    }
    if (style.stroke) {
      ctx.strokeStyle = style.stroke.color;
      ctx.lineWidth = (style.stroke.width ?? 2) * this.tf.scale;
      if (style.stroke.dash) ctx.setLineDash(style.stroke.dash.map((d) => d * this.tf.scale));
      ctx.stroke();
    }
    ctx.restore();
  }

  circle(center: Vec, r: number, style: ShapeStyle): void {
    const { ctx } = this;
    const [x, y] = this.p(center);
    ctx.save();
    ctx.globalAlpha = style.alpha ?? 1;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r * this.tf.scale), 0, Math.PI * 2);
    if (style.fill) {
      ctx.fillStyle = style.fill;
      ctx.fill();
    }
    if (style.stroke) {
      ctx.strokeStyle = style.stroke.color;
      ctx.lineWidth = (style.stroke.width ?? 2) * this.tf.scale;
      if (style.stroke.dash) ctx.setLineDash(style.stroke.dash.map((d) => d * this.tf.scale));
      ctx.stroke();
    }
    ctx.restore();
  }

  text(line: string, at: Vec, style: TextStyle): void {
    const { ctx } = this;
    const [x, y] = this.p(at);
    ctx.save();
    ctx.globalAlpha = style.alpha ?? 1;
    ctx.fillStyle = style.color;
    ctx.textAlign = style.align ?? "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = fontOf({ ...style, size: style.size * this.tf.scale }, this.fonts.sans, this.fonts.mono);
    ctx.fillText(line, x, y);
    ctx.restore();
  }

  measure(line: string, style: Pick<TextStyle, "size" | "mono" | "weight">): number {
    const { ctx } = this;
    ctx.save();
    ctx.font = fontOf(style, this.fonts.sans, this.fonts.mono);
    const w = ctx.measureText(line).width;
    ctx.restore();
    return w;
  }

  lineHeight(size: number): number {
    return size * 1.35;
  }
}

/** Aproximación de ancho cuando no hay canvas (tests, export en frío). */
export function approxMeasure(line: string, style: Pick<TextStyle, "size" | "mono">): number {
  return line.length * style.size * (style.mono ? 0.6 : 0.53);
}

const measurerCache = new Map<string, Measurer | null>();

/**
 * Medidor con las métricas REALES de la fuente. Es lo que separa una auditoría
 * que sirve de una que adivina: la heurística por cantidad de caracteres se
 * equivoca fácil en 20-40 px con texto proporcional, justo el margen donde
 * viven los solapamientos que hay que detectar.
 *
 * Devuelve `null` fuera del navegador; ahí el llamador cae en `approxMeasure`.
 */
export function createTextMeasurer(fonts: SurfaceFonts = DEFAULT_FONTS): Measurer | null {
  const key = `${fonts.sans}|${fonts.mono}`;
  const cached = measurerCache.get(key);
  if (cached !== undefined) return cached;

  let measurer: Measurer | null = null;
  if (typeof document !== "undefined") {
    const ctx = document.createElement("canvas").getContext("2d");
    if (ctx) {
      measurer = (line, style) => {
        ctx.font = fontOf(style, fonts.sans, fonts.mono);
        return ctx.measureText(line).width;
      };
    }
  }
  measurerCache.set(key, measurer);
  return measurer;
}

/** El mejor medidor disponible en el entorno actual. */
export function bestMeasurer(fonts?: SurfaceFonts): Measurer {
  return createTextMeasurer(fonts) ?? approxMeasure;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const fmt = (n: number) => (Math.round(n * 100) / 100).toString();

/** Superficie que emite un documento SVG (export vectorial). */
export class SvgSurface implements Surface {
  private parts: string[] = [];
  private bg = "none";

  constructor(
    private w: number,
    private h: number,
    private fonts: SurfaceFonts,
    private measurer: Measurer = approxMeasure,
  ) {}

  setStep(id: string | null): void {
    if (id) this.parts.push(`<!-- ${esc(id)} -->`);
  }

  background(color: string): void {
    this.bg = color;
  }

  private path(points: Vec[], close: boolean): string {
    return (
      points.map((p, i) => `${i === 0 ? "M" : "L"}${fmt(p[0])} ${fmt(p[1])}`).join(" ") + (close ? " Z" : "")
    );
  }

  polyline(points: Vec[], style: StrokeStyle): void {
    if (points.length < 2) return;
    this.parts.push(
      `<path d="${this.path(points, false)}" fill="none" stroke="${style.color}" stroke-width="${fmt(
        style.width ?? 2.5,
      )}" stroke-linecap="round" stroke-linejoin="round"${
        style.dash ? ` stroke-dasharray="${style.dash.join(" ")}"` : ""
      }${style.alpha !== undefined && style.alpha < 1 ? ` opacity="${fmt(style.alpha)}"` : ""}/>`,
    );
  }

  polygon(points: Vec[], style: ShapeStyle): void {
    if (points.length < 3) return;
    this.parts.push(
      `<path d="${this.path(points, true)}" fill="${style.fill ?? "none"}"${
        style.stroke
          ? ` stroke="${style.stroke.color}" stroke-width="${fmt(style.stroke.width ?? 2)}"`
          : ` stroke="none"`
      }${style.alpha !== undefined && style.alpha < 1 ? ` opacity="${fmt(style.alpha)}"` : ""}/>`,
    );
  }

  circle(center: Vec, r: number, style: ShapeStyle): void {
    this.parts.push(
      `<circle cx="${fmt(center[0])}" cy="${fmt(center[1])}" r="${fmt(Math.max(0, r))}" fill="${
        style.fill ?? "none"
      }"${
        style.stroke ? ` stroke="${style.stroke.color}" stroke-width="${fmt(style.stroke.width ?? 2)}"` : ""
      }${style.alpha !== undefined && style.alpha < 1 ? ` opacity="${fmt(style.alpha)}"` : ""}/>`,
    );
  }

  text(line: string, at: Vec, style: TextStyle): void {
    const anchor = style.align === "left" ? "start" : style.align === "right" ? "end" : "middle";
    this.parts.push(
      `<text x="${fmt(at[0])}" y="${fmt(at[1])}" fill="${style.color}" font-size="${fmt(
        style.size,
      )}" font-family="${esc(style.mono ? this.fonts.mono : this.fonts.sans)}" font-weight="${
        style.weight ?? (style.mono ? 400 : 600)
      }" text-anchor="${anchor}"${
        style.alpha !== undefined && style.alpha < 1 ? ` opacity="${fmt(style.alpha)}"` : ""
      }>${esc(line)}</text>`,
    );
  }

  measure(line: string, style: Pick<TextStyle, "size" | "mono" | "weight">): number {
    return this.measurer(line, style);
  }

  lineHeight(size: number): number {
    return size * 1.35;
  }

  toString(): string {
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.w}" height="${this.h}">`,
      this.bg !== "none" ? `<rect width="${this.w}" height="${this.h}" fill="${this.bg}"/>` : "",
      ...this.parts,
      `</svg>`,
    ].join("\n");
  }
}

/** Primitiva registrada por `RecordingSurface`. */
export interface Ink {
  step: string | null;
  kind: "line" | "shape" | "circle" | "text";
  points: Vec[];
  /** Solo para texto: contenido y caja tipográfica. */
  text?: string;
}

/**
 * Superficie que no pinta: registra la geometría emitida. Es la base de la
 * auditoría de layout (detección de solapamientos) y de los tests del motor.
 */
export class RecordingSurface implements Surface {
  readonly ink: Ink[] = [];
  private current: string | null = null;

  constructor(private measurer: Measurer = approxMeasure) {}

  setStep(id: string | null): void {
    this.current = id;
  }

  background(): void {
    /* sin tinta */
  }

  polyline(points: Vec[]): void {
    if (points.length) this.ink.push({ step: this.current, kind: "line", points });
  }

  polygon(points: Vec[]): void {
    if (points.length) this.ink.push({ step: this.current, kind: "shape", points });
  }

  circle(center: Vec, r: number): void {
    this.ink.push({
      step: this.current,
      kind: "circle",
      points: [
        [center[0] - r, center[1] - r],
        [center[0] + r, center[1] + r],
      ],
    });
  }

  text(line: string, at: Vec, style: TextStyle): void {
    const w = this.measure(line, style);
    const align = style.align ?? "center";
    const x = align === "left" ? at[0] : align === "right" ? at[0] - w : at[0] - w / 2;
    // Caja tipográfica aproximada: ascendente 0.78em, descendente 0.22em.
    this.ink.push({
      step: this.current,
      kind: "text",
      text: line,
      points: [
        [x, at[1] - style.size * 0.78],
        [x + w, at[1] + style.size * 0.22],
      ],
    });
  }

  measure(line: string, style: Pick<TextStyle, "size" | "mono" | "weight">): number {
    return this.measurer(line, style);
  }

  lineHeight(size: number): number {
    return size * 1.35;
  }
}
