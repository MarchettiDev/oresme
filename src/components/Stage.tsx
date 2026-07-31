import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { drawFrame } from "@/oresme/export";
import type { Box } from "@/oresme/geometry";
import { inspect } from "@/oresme/layout";
import { containTransform } from "@/oresme/surface";
import type { Theme } from "@/oresme/theme";
import type { Env, Scene } from "@/oresme/types";

interface Props {
  scene: Scene;
  t: number;
  params: Env;
  theme: Theme;
  /** Relación de aspecto del lienzo (ancho/alto). */
  ratio: number;
  reducedMotion?: boolean;
  /** Dibuja las cajas de cada trazo por encima del frame. */
  inspector?: boolean;
  /** Caja resaltada (viene de un hallazgo de la revisión). */
  focus?: Box | null;
  showTime?: boolean;
  className?: string;
}

const MAX_DPR = 2;

/**
 * Lienzo de la escena. Se redibuja ante cualquier cambio de `t`, parámetros o
 * tema — nunca guarda lo dibujado, así el frame siempre corresponde al tiempo
 * exacto que muestra la línea de tiempo.
 */
export default function Stage({
  scene,
  t,
  params,
  theme,
  ratio,
  reducedMotion,
  inspector,
  focus,
  showTime,
  className,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 960, h: 540 });

  // El lienzo ocupa todo lo que pueda respetando el aspecto elegido.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const fit = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width < 2 || height < 2) return;
      const w = Math.min(width, height * ratio);
      setSize({ w: Math.floor(w), h: Math.floor(w / ratio) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ratio]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const pw = Math.round(size.w * dpr);
    const ph = Math.round(size.h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawFrame(ctx, { scene, t, width: pw, height: ph, theme, params, reducedMotion });

    if (!inspector && !focus) return;
    const tf = containTransform(scene.w, scene.h, pw, ph);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (inspector) {
      for (const item of inspect(scene, t, params)) {
        ctx.strokeStyle = item.kind === "text" ? "rgba(59,158,255,0.85)" : "rgba(255,122,41,0.35)";
        ctx.lineWidth = 1 * dpr;
        ctx.setLineDash(item.kind === "text" ? [] : [4 * dpr, 4 * dpr]);
        ctx.strokeRect(
          item.box.x * tf.scale + tf.dx,
          item.box.y * tf.scale + tf.dy,
          item.box.w * tf.scale,
          item.box.h * tf.scale,
        );
      }
    }
    if (focus) {
      ctx.setLineDash([]);
      ctx.strokeStyle = "#f0506e";
      ctx.lineWidth = 2.5 * dpr;
      ctx.strokeRect(
        focus.x * tf.scale + tf.dx - 4,
        focus.y * tf.scale + tf.dy - 4,
        focus.w * tf.scale + 8,
        focus.h * tf.scale + 8,
      );
    }
    ctx.restore();
  }, [scene, t, params, theme, size, reducedMotion, inspector, focus]);

  return (
    <div ref={wrapRef} className={className ?? "stage-wrap"}>
      <div className="stage" style={{ width: size.w, height: size.h }}>
        <canvas
          ref={canvasRef}
          style={{ width: size.w, height: size.h }}
          role="img"
          aria-label={`${scene.title}. ${scene.description ?? ""}`}
        />
        {showTime && <div className="stage-badge">{t.toFixed(2)}s</div>}
      </div>
    </div>
  );
}
