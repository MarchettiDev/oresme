import { useEffect, useMemo, useState } from "react";
import Stage from "@/components/Stage";
import { usePlayer, useReducedMotion } from "@/hooks/usePlayer";
import { buildTimeline, slideNotes } from "@/oresme/timeline";
import type { Theme } from "@/oresme/theme";
import type { Env, Scene } from "@/oresme/types";

interface Props {
  scene: Scene;
  params: Env;
  theme: Theme;
  ratio: number;
  onExit: () => void;
}

/**
 * Modo presentación: pantalla completa, avance por bloques y notas del orador
 * solo para quien expone. Pensado para dar una charla con esto proyectado, sin
 * que se vea nunca un panel ni un cursor de edición.
 */
export default function Presenter({ scene, params, theme, ratio, onExit }: Props) {
  const timeline = useMemo(() => buildTimeline(scene), [scene]);
  const notes = useMemo(() => slideNotes(scene), [scene]);
  const player = usePlayer(timeline.total);
  const reduced = useReducedMotion();
  const [showNotes, setShowNotes] = useState(true);
  const [black, setBlack] = useState(false);
  const [bar, setBar] = useState(true);

  const slide = timeline.slides.findIndex((s) => player.t <= s + 1e-6);
  const index = slide === -1 ? timeline.slides.length - 1 : slide;

  useEffect(() => {
    document.documentElement.requestFullscreen?.().catch(() => undefined);
    const timer = setTimeout(() => setBar(false), 2600);
    return () => {
      clearTimeout(timer);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    const next = () => {
      const target = timeline.slides.find((s) => s > player.t + 0.05);
      if (target === undefined) return;
      player.playUntil(target);
    };
    const prev = () => {
      const bounds = [0, ...timeline.slides];
      const target = [...bounds].reverse().find((s) => s < player.t - 0.15) ?? 0;
      player.pause();
      player.seek(target);
    };
    const onKey = (e: KeyboardEvent) => {
      const key = e.key;
      if (["ArrowRight", " ", "Enter", "PageDown", "n"].includes(key)) next();
      else if (["ArrowLeft", "PageUp", "p"].includes(key)) prev();
      else if (key === "Home") player.seek(0);
      else if (key === "End") player.seek(timeline.total);
      else if (key === "Escape") onExit();
      else if (key === "b" || key === ".") setBlack((v) => !v);
      else if (key === "s") setShowNotes((v) => !v);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [player, timeline, onExit]);

  const currentNotes = notes[index] ?? [];

  return (
    <div className="presenter" onPointerMove={() => setBar(true)} onPointerLeave={() => setBar(false)}>
      {!black && (
        <Stage
          scene={scene}
          t={player.t}
          params={params}
          theme={theme}
          ratio={ratio}
          reducedMotion={reduced}
          className="presenter-fill"
        />
      )}

      {showNotes && currentNotes.length > 0 && !black && (
        <div className="presenter-notes">
          {currentNotes.map((n, i) => (
            <p key={i} style={{ margin: i ? "8px 0 0" : 0 }}>
              {n}
            </p>
          ))}
        </div>
      )}

      <div className={`presenter-bar ${bar ? "show" : ""}`}>
        <span className="mono" style={{ fontSize: 12, opacity: 0.8 }}>
          {index + 1} / {timeline.slides.length}
        </span>
        <div className="dots" aria-hidden>
          {timeline.slides.map((_, i) => (
            <i key={i} className={i <= index ? "on" : ""} />
          ))}
        </div>
        <span className="mono" style={{ fontSize: 12, opacity: 0.6 }}>
          → avanzar · ← volver · S notas · B negro · Esc salir
        </span>
        <button className="btn" onClick={onExit}>
          Salir
        </button>
      </div>
    </div>
  );
}
