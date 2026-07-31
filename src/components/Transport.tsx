import { useCallback, useRef } from "react";
import type { Player } from "@/hooks/usePlayer";
import type { Timeline as TL } from "@/oresme/timeline";

const fmt = (v: number) => `${v.toFixed(2)}s`;

interface TimelineProps {
  timeline: TL;
  t: number;
  onSeek: (t: number) => void;
}

/**
 * Línea de tiempo con marcas: cada tick es un paso y los altos son los cortes
 * de bloque. Sirve para leer la estructura de la escena de un vistazo, no solo
 * para arrastrar.
 */
export function Timeline({ timeline, t, onSeek }: TimelineProps) {
  const ref = useRef<HTMLDivElement>(null);
  const total = timeline.total || 1;

  const seekFromEvent = useCallback(
    (clientX: number) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      onSeek(((clientX - rect.left) / rect.width) * total);
    },
    [onSeek, total],
  );

  return (
    <div
      ref={ref}
      className="timeline"
      role="slider"
      tabIndex={0}
      aria-label="Línea de tiempo"
      aria-valuemin={0}
      aria-valuemax={Number(total.toFixed(2))}
      aria-valuenow={Number(t.toFixed(2))}
      aria-valuetext={fmt(t)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        seekFromEvent(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.buttons === 1) seekFromEvent(e.clientX);
      }}
      onKeyDown={(e) => {
        const stepSize = e.shiftKey ? 1 : 0.1;
        if (e.key === "ArrowRight") onSeek(t + stepSize);
        else if (e.key === "ArrowLeft") onSeek(t - stepSize);
        else if (e.key === "Home") onSeek(0);
        else if (e.key === "End") onSeek(total);
        else return;
        e.preventDefault();
      }}
    >
      <div className="timeline-track">
        <div className="timeline-fill" style={{ width: `${Math.min(100, (t / total) * 100)}%` }} />
      </div>
      {timeline.steps.map((s) => (
        <i key={s.id} className="timeline-mark" style={{ left: `${(s.start / total) * 100}%` }} />
      ))}
      {timeline.slides.slice(0, -1).map((s, i) => (
        <i key={`slide-${i}`} className="timeline-mark slide" style={{ left: `${(s / total) * 100}%` }} />
      ))}
      <i className="timeline-head" style={{ left: `${Math.min(100, (t / total) * 100)}%` }} />
    </div>
  );
}

interface TransportProps {
  player: Player;
  timeline: TL;
  onPresent: () => void;
}

export default function Transport({ player, timeline, onPresent }: TransportProps) {
  const { t, playing, speed, loop } = player;

  const jump = (dir: 1 | -1) => {
    const bounds = [0, ...timeline.slides];
    const target =
      dir === 1
        ? bounds.find((b) => b > t + 0.05) ?? timeline.total
        : [...bounds].reverse().find((b) => b < t - 0.05) ?? 0;
    player.seek(target);
  };

  return (
    <div className="transport">
      <button className="btn icon" onClick={() => jump(-1)} title="Bloque anterior (Shift + ←)" aria-label="Bloque anterior">
        ⏮
      </button>
      <button className="btn primary" onClick={player.toggle} title="Reproducir / pausar (Espacio)" style={{ minWidth: 96 }}>
        {playing ? "❚❚ Pausa" : "▶ Reproducir"}
      </button>
      <button className="btn icon" onClick={() => jump(1)} title="Bloque siguiente (Shift + →)" aria-label="Bloque siguiente">
        ⏭
      </button>
      <button className="btn icon" onClick={player.restart} title="Desde el principio (R)" aria-label="Reiniciar">
        ↺
      </button>

      <Timeline timeline={timeline} t={t} onSeek={player.seek} />

      <span className="time">
        {fmt(t)} / {fmt(timeline.total)}
      </span>

      <div className="seg" role="group" aria-label="Velocidad">
        {[0.5, 1, 2].map((s) => (
          <button key={s} aria-pressed={speed === s} onClick={() => player.setSpeed(s)}>
            {s}×
          </button>
        ))}
      </div>

      <button
        className="btn icon"
        aria-pressed={loop}
        onClick={() => player.setLoop(!loop)}
        title="Repetir en bucle"
        style={loop ? { borderColor: "var(--accent)", color: "var(--accent)" } : undefined}
      >
        ⟳
      </button>

      <button className="btn" onClick={onPresent} title="Modo presentación (F)">
        ⛶ Presentar
      </button>
    </div>
  );
}
