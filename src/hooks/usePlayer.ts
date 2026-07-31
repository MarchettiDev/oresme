import { useCallback, useEffect, useRef, useState } from "react";

export interface Player {
  t: number;
  playing: boolean;
  speed: number;
  loop: boolean;
  setT: (t: number) => void;
  seek: (t: number) => void;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  restart: () => void;
  setSpeed: (s: number) => void;
  setLoop: (v: boolean) => void;
  /** Reproduce hasta `stop` y pausa ahí (modo presentación). */
  playUntil: (stop: number) => void;
}

/**
 * Reloj de reproducción. El tiempo es la ÚNICA fuente de verdad: la UI nunca
 * guarda "qué se dibujó", solo en qué segundo está. Así el scrub y el replay
 * salen exactos y cualquier cambio de escena se ve al instante.
 */
export function usePlayer(total: number): Player {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(true);
  const stopAt = useRef<number | null>(null);
  const raf = useRef(0);
  const last = useRef(0);
  const totalRef = useRef(total);
  totalRef.current = total;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const loopRef = useRef(loop);
  loopRef.current = loop;

  useEffect(() => {
    if (!playing) return;
    last.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last.current) / 1000) * speedRef.current;
      last.current = now;
      setT((prev) => {
        let next = prev + dt;
        const limit = stopAt.current;
        if (limit !== null && next >= limit) {
          stopAt.current = null;
          setPlaying(false);
          return limit;
        }
        if (next >= totalRef.current) {
          if (loopRef.current) next = 0;
          else {
            setPlaying(false);
            return totalRef.current;
          }
        }
        return next;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing]);

  const seek = useCallback((value: number) => {
    stopAt.current = null;
    setT(Math.max(0, Math.min(totalRef.current, value)));
  }, []);

  const play = useCallback(() => {
    stopAt.current = null;
    setT((prev) => (prev >= totalRef.current - 0.01 ? 0 : prev));
    setPlaying(true);
  }, []);

  const pause = useCallback(() => {
    stopAt.current = null;
    setPlaying(false);
  }, []);

  const toggle = useCallback(() => (playing ? pause() : play()), [playing, pause, play]);

  const restart = useCallback(() => {
    stopAt.current = null;
    setT(0);
    setPlaying(true);
  }, []);

  const playUntil = useCallback((stop: number) => {
    stopAt.current = stop;
    setPlaying(true);
  }, []);

  return { t, playing, speed, loop, setT, seek, play, pause, toggle, restart, setSpeed, setLoop, playUntil };
}

/** `prefers-reduced-motion` en vivo: apaga animaciones cíclicas del lienzo. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}
