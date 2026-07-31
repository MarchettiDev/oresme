import type { Scene } from "@/oresme/types";
import { algorithmScenes } from "./algorithms";
import { intro, plantilla } from "./intro";
import { mathScenes } from "./math";
import { systemScenes } from "./systems";

/** Galería incluida. Agregar una escena = agregarla acá. */
export const builtinScenes: Scene[] = [intro, ...mathScenes, ...algorithmScenes, ...systemScenes, plantilla];

export { plantilla, intro };

export function getScene(id: string): Scene | undefined {
  return builtinScenes.find((s) => s.id === id);
}

/** Escenas agrupadas por categoría, respetando el orden de declaración. */
export function byCategory(scenes: Scene[] = builtinScenes): [string, Scene[]][] {
  const groups = new Map<string, Scene[]>();
  for (const scene of scenes) {
    const key = scene.category ?? "Otras";
    const list = groups.get(key);
    if (list) list.push(scene);
    else groups.set(key, [scene]);
  }
  return [...groups.entries()];
}
