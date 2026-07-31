import { renderScene, defaultParams } from "./renderer";
import { CanvasSurface, SvgSurface, containTransform, type SurfaceFonts } from "./surface";
import { getTheme, type Theme } from "./theme";
import { buildTimeline } from "./timeline";
import type { Env, Scene } from "./types";

export type Aspect = "16:9" | "9:16" | "1:1" | "4:3";

/** Resolución de export por aspecto (el preview escala vía CSS). */
export const ASPECTS: Record<Aspect, [number, number]> = {
  "16:9": [1920, 1080],
  "9:16": [1080, 1920],
  "1:1": [1080, 1080],
  "4:3": [1440, 1080],
};

export interface FrameOptions {
  scene: Scene;
  t: number;
  width: number;
  height: number;
  theme?: Theme;
  params?: Env;
  fonts?: SurfaceFonts;
  /** Sin fondo: útil para pegar el SVG sobre una slide. */
  transparent?: boolean;
  reducedMotion?: boolean;
}

const DEFAULT_FONTS: SurfaceFonts = {
  sans: "Inter, ui-sans-serif, system-ui, sans-serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
};

/** Dibuja un frame sobre un canvas ya dimensionado. */
export function drawFrame(ctx: CanvasRenderingContext2D, opts: FrameOptions): void {
  const theme = opts.theme ?? getTheme(opts.scene.theme);
  const tf = containTransform(opts.scene.w, opts.scene.h, opts.width, opts.height);
  const surface = new CanvasSurface(ctx, tf, opts.fonts ?? DEFAULT_FONTS);
  renderScene(surface, opts.scene, opts.t, {
    theme,
    params: opts.params,
    reducedMotion: opts.reducedMotion,
  });
}

/** PNG del frame actual, a resolución de export. */
export async function exportPNG(opts: FrameOptions): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = opts.width;
  canvas.height = opts.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo crear el contexto 2D");
  drawFrame(ctx, opts);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("No se pudo generar el PNG");
  return blob;
}

/** SVG vectorial del frame actual (para slides, papers o impresión). */
export function exportSVG(opts: FrameOptions): string {
  const theme = opts.theme ?? getTheme(opts.scene.theme);
  const fonts = opts.fonts ?? DEFAULT_FONTS;
  // Se mide con un canvas real para que el texto no baile respecto al preview.
  const probe = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  const measurer = probe
    ? (line: string, style: { size: number; mono?: boolean; weight?: number }) => {
        probe.font = `${style.weight ?? (style.mono ? 400 : 600)} ${style.size}px ${
          style.mono ? fonts.mono : fonts.sans
        }`;
        return probe.measureText(line).width;
      }
    : undefined;

  const surface = new SvgSurface(opts.scene.w, opts.scene.h, fonts, measurer);
  renderScene(surface, opts.scene, opts.t, {
    theme: opts.transparent ? { ...theme, colors: { ...theme.colors, bg: "none" } } : theme,
    params: opts.params,
    reducedMotion: true,
  });
  return surface.toString();
}

export interface RecordOptions {
  scene: Scene;
  aspect: Aspect;
  fps?: number;
  theme?: Theme;
  params?: Env;
  fonts?: SurfaceFonts;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/**
 * Graba la escena a WebM.
 *
 * Render fuera de pantalla a la resolución del aspecto elegido (no depende del
 * tamaño de la ventana) y frames empujados a mano con `requestFrame`, pero
 * marcando el ritmo con reloj real para que la duración del video coincida con
 * la de la escena.
 */
export async function recordWebM(opts: RecordOptions): Promise<Blob> {
  const [w, h] = ASPECTS[opts.aspect];
  const fps = opts.fps ?? 30;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo crear el contexto 2D");

  const stream = canvas.captureStream(0);
  const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
  const mime =
    ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(
      (m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m),
    ) ?? "video/webm";
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);

  const total = buildTimeline(opts.scene).total;
  const frames = Math.max(1, Math.round(total * fps));
  const done = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start();
  const started = performance.now();
  for (let i = 0; i < frames; i++) {
    if (opts.signal?.aborted) break;
    drawFrame(ctx, {
      scene: opts.scene,
      t: i / fps,
      width: w,
      height: h,
      theme: opts.theme,
      params: opts.params,
      fonts: opts.fonts,
    });
    track.requestFrame();
    opts.onProgress?.((i + 1) / frames);
    const target = started + ((i + 1) * 1000) / fps;
    const wait = target - performance.now();
    if (wait > 0) await sleep(wait);
  }
  recorder.stop();
  await done;
  return new Blob(chunks, { type: "video/webm" });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Dispara la descarga de un blob con el nombre indicado. */
export function download(blob: Blob | string, filename: string, type = "text/plain"): void {
  const data = typeof blob === "string" ? new Blob([blob], { type }) : blob;
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Nombre de archivo estable y sin sorpresas para cualquier sistema. */
export function slug(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export { defaultParams };
