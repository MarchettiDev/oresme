import { useCallback, useEffect, useState } from "react";
import type { Scene } from "@/oresme/types";

const SCENES_KEY = "oresme.scenes.v1";
const PREFS_KEY = "oresme.prefs.v1";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Escenas del usuario en localStorage. Sin cuenta, sin backend: se abre la
 * página y lo que hiciste sigue ahí. El export a JSON es la vía de respaldo.
 */
export function useLocalScenes() {
  const [scenes, setScenes] = useState<Scene[]>(() => read<Scene[]>(SCENES_KEY, []));

  useEffect(() => {
    try {
      localStorage.setItem(SCENES_KEY, JSON.stringify(scenes));
    } catch {
      /* cuota llena: la sesión sigue, solo no persiste */
    }
  }, [scenes]);

  const save = useCallback((scene: Scene) => {
    setScenes((prev) => {
      const i = prev.findIndex((s) => s.id === scene.id);
      if (i === -1) return [...prev, scene];
      const next = [...prev];
      next[i] = scene;
      return next;
    });
  }, []);

  const remove = useCallback((id: string) => {
    setScenes((prev) => prev.filter((s) => s.id !== id));
  }, []);

  return { scenes, save, remove };
}

export interface Prefs {
  uiTheme: "dark" | "light";
  sceneTheme: string;
  aspect: string;
  panel: string;
  inspector: boolean;
}

const DEFAULT_PREFS: Prefs = {
  uiTheme: "dark",
  sceneTheme: "",
  aspect: "16:9",
  panel: "controles",
  inspector: false,
};

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...DEFAULT_PREFS, ...read(PREFS_KEY, {}) }));

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      /* sin persistencia, la app funciona igual */
    }
    document.documentElement.dataset.ui = prefs.uiTheme;
  }, [prefs]);

  const set = useCallback(<K extends keyof Prefs>(key: K, value: Prefs[K]) => {
    setPrefs((p) => ({ ...p, [key]: value }));
  }, []);

  return { prefs, set };
}

/** Copia texto al portapapeles con fallback para contextos sin permiso. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}
