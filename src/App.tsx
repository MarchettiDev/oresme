import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AuditPanel from "@/components/AuditPanel";
import EditorPanel from "@/components/EditorPanel";
import NotesPanel from "@/components/NotesPanel";
import ParamsPanel from "@/components/ParamsPanel";
import Presenter from "@/components/Presenter";
import SceneList from "@/components/SceneList";
import Shortcuts from "@/components/Shortcuts";
import Stage from "@/components/Stage";
import { useToast } from "@/components/Toasts";
import Transport from "@/components/Transport";
import { usePlayer, useReducedMotion } from "@/hooks/usePlayer";
import { copyText, useLocalScenes, usePrefs } from "@/hooks/useStore";
import { builtinScenes, intro, plantilla } from "@/scenes";
import { ASPECTS, download, exportPNG, exportSVG, recordWebM, slug, type Aspect } from "@/oresme/export";
import type { Box } from "@/oresme/geometry";
import { auditScene } from "@/oresme/layout";
import { defaultParams } from "@/oresme/renderer";
import { sceneFromHash, shareUrl } from "@/oresme/share";
import { getTheme, THEMES } from "@/oresme/theme";
import { buildTimeline } from "@/oresme/timeline";
import type { Env, Scene } from "@/oresme/types";

const RATIO: Record<Aspect, number> = { "16:9": 16 / 9, "9:16": 9 / 16, "1:1": 1, "4:3": 4 / 3 };
const ASPECT_LIST = Object.keys(ASPECTS) as Aspect[];

type Panel = "controles" | "codigo" | "revision" | "notas";

export default function App() {
  const toast = useToast();
  const { prefs, set } = usePrefs();
  const { scenes: mine, save, remove } = useLocalScenes();
  const reduced = useReducedMotion();

  const [scene, setScene] = useState<Scene>(intro);
  const [params, setParams] = useState<Env>(() => defaultParams(intro));
  const [panel, setPanel] = useState<Panel>((prefs.panel as Panel) ?? "controles");
  const [presenting, setPresenting] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [focus, setFocus] = useState<Box | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  /** Escena que el hash de la URL representa hoy, serializada. */
  const hashScene = useRef<string | null>(null);

  const timeline = useMemo(() => buildTimeline(scene), [scene]);
  const player = usePlayer(timeline.total);
  const theme = useMemo(
    () => getTheme(prefs.sceneTheme || scene.theme),
    [prefs.sceneTheme, scene.theme],
  );
  const aspect = (ASPECT_LIST.includes(prefs.aspect as Aspect) ? prefs.aspect : "16:9") as Aspect;
  const issues = useMemo(() => auditScene(scene, { params }), [scene, params]);
  const errorCount = issues.filter((i) => i.level === "error").length;

  // Escena compartida por URL: gana sobre la de arranque.
  useEffect(() => {
    sceneFromHash().then((shared) => {
      if (!shared) return;
      hashScene.current = JSON.stringify(shared);
      setScene(shared);
      setParams(defaultParams(shared));
      toast.show(`Escena compartida cargada: ${shared.title}`, "ok");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // El enlace de la barra tiene que describir lo que está en pantalla. Apenas
  // la escena deja de coincidir con la compartida —cambio de escena o edición—
  // el hash se retira, para que recargar no resucite una versión vieja.
  useEffect(() => {
    if (!location.hash.includes("s=")) return;
    if (hashScene.current === JSON.stringify(scene)) return;
    hashScene.current = null;
    history.replaceState(null, "", location.pathname + location.search);
  }, [scene]);

  const openScene = useCallback(
    (next: Scene) => {
      setScene(next);
      setParams(defaultParams(next));
      setFocus(null);
      player.seek(0);
      player.play();
    },
    [player],
  );

  const applyEdit = useCallback((next: Scene) => {
    setScene(next);
    // Los parámetros nuevos entran con su valor por defecto; los que ya estaban
    // conservan lo que el usuario venía moviendo.
    setParams((prev) => ({ ...defaultParams(next), ...pick(prev, next) }));
  }, []);

  const exportImage = useCallback(
    async (kind: "png" | "svg") => {
      const [w, h] = ASPECTS[aspect];
      const name = `${slug(scene.title)}-${player.t.toFixed(2)}s`;
      try {
        if (kind === "png") {
          const blob = await exportPNG({ scene, t: player.t, width: w, height: h, theme, params });
          download(blob, `${name}.png`);
        } else {
          download(exportSVG({ scene, t: player.t, width: w, height: h, theme, params }), `${name}.svg`, "image/svg+xml");
        }
        toast.show(`${kind.toUpperCase()} descargado`, "ok");
      } catch (err) {
        toast.show(`No se pudo exportar: ${(err as Error).message}`, "error");
      }
    },
    [aspect, scene, player.t, theme, params, toast],
  );

  const record = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    player.pause();
    const id = toast.show(`Grabando ${ASPECTS[aspect][0]}×${ASPECTS[aspect][1]}…`);
    toast.update(id, { progress: 0 });
    try {
      const blob = await recordWebM({
        scene,
        aspect,
        theme,
        params,
        onProgress: (f) => toast.update(id, { progress: f }),
      });
      download(blob, `${slug(scene.title)}-${aspect.replace(":", "x")}.webm`);
      toast.dismiss(id);
      toast.show("Video listo", "ok");
    } catch (err) {
      toast.dismiss(id);
      toast.show(`Falló la grabación: ${(err as Error).message}`, "error");
    } finally {
      setBusy(false);
    }
  }, [busy, scene, aspect, theme, params, player, toast]);

  const share = useCallback(async () => {
    const url = await shareUrl(scene);
    if (url.length > 8000) {
      toast.show("La escena es muy grande para un enlace; usá el export .json", "error");
      return;
    }
    hashScene.current = JSON.stringify(scene);
    history.replaceState(null, "", url);
    toast.show((await copyText(url)) ? "Enlace copiado" : "Enlace en la barra de direcciones", "ok");
  }, [scene, toast]);

  const newScene = useCallback(() => {
    const id = `escena-${Date.now().toString(36)}`;
    openScene({ ...structuredClone(plantilla), id, title: "Escena sin título", category: "Mis escenas" });
    setPanel("codigo");
    toast.show("Escena nueva: editala en la pestaña Código", "ok");
  }, [openScene, toast]);

  const importScene = useCallback(() => fileRef.current?.click(), []);

  const onFile = useCallback(
    async (file: File) => {
      try {
        const parsed = JSON.parse(await file.text()) as Scene;
        if (!Array.isArray(parsed.steps)) throw new Error("El archivo no tiene pasos");
        openScene(parsed);
        toast.show(`Importada: ${parsed.title ?? file.name}`, "ok");
      } catch (err) {
        toast.show(`No se pudo importar: ${(err as Error).message}`, "error");
      }
    },
    [openScene, toast],
  );

  // Atajos globales. No se disparan mientras se escribe en un campo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (presenting) return;
      const jump = (dir: 1 | -1) => {
        const bounds = [0, ...timeline.slides];
        player.seek(
          dir === 1
            ? bounds.find((b) => b > player.t + 0.05) ?? timeline.total
            : [...bounds].reverse().find((b) => b < player.t - 0.05) ?? 0,
        );
      };
      switch (e.key) {
        case " ":
          player.toggle();
          break;
        case "ArrowRight":
          e.shiftKey ? jump(1) : player.seek(player.t + 0.1);
          break;
        case "ArrowLeft":
          e.shiftKey ? jump(-1) : player.seek(player.t - 0.1);
          break;
        case "Home":
          player.seek(0);
          break;
        case "End":
          player.seek(timeline.total);
          break;
        case "r":
          player.restart();
          break;
        case "f":
          setPresenting(true);
          break;
        case "i":
          set("inspector", !prefs.inspector);
          break;
        case "g":
          void record();
          break;
        case "p":
          void exportImage("png");
          break;
        case "s":
          void exportImage("svg");
          break;
        case "c":
          void share();
          break;
        case "?":
          setHelpOpen(true);
          break;
        case "1":
        case "2":
        case "3":
        case "4":
          set("aspect", ASPECT_LIST[Number(e.key) - 1]);
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [player, timeline, presenting, prefs.inspector, set, record, exportImage, share]);

  if (presenting) {
    return (
      <Presenter
        scene={scene}
        params={params}
        theme={theme}
        ratio={RATIO[aspect]}
        onExit={() => setPresenting(false)}
      />
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <Logo />
          Oresme <small>escenas explicativas</small>
        </div>

        <div className="topbar-spacer" />

        <div className="seg" role="group" aria-label="Relación de aspecto">
          {ASPECT_LIST.map((a) => (
            <button key={a} aria-pressed={aspect === a} onClick={() => set("aspect", a)}>
              {a}
            </button>
          ))}
        </div>

        <select
          className="field"
          style={{ width: 150 }}
          value={prefs.sceneTheme}
          onChange={(e) => set("sceneTheme", e.target.value)}
          aria-label="Tema del lienzo"
        >
          <option value="">Tema de la escena</option>
          {THEMES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        <button className="btn" onClick={() => void exportImage("png")} title="Exportar PNG (P)">
          PNG
        </button>
        <button className="btn" onClick={() => void exportImage("svg")} title="Exportar SVG (S)">
          SVG
        </button>
        <button className="btn" onClick={() => void record()} disabled={busy} title="Grabar video (G)">
          {busy ? "Grabando…" : "⏺ Video"}
        </button>
        <button className="btn" onClick={() => void share()} title="Copiar enlace (C)">
          Compartir
        </button>
        <button
          className="btn icon"
          onClick={() => set("uiTheme", prefs.uiTheme === "dark" ? "light" : "dark")}
          title="Cambiar el tema de la interfaz"
          aria-label="Cambiar el tema de la interfaz"
        >
          {prefs.uiTheme === "dark" ? "☾" : "☀"}
        </button>
        <button className="btn icon" onClick={() => setHelpOpen(true)} title="Atajos (?)" aria-label="Atajos">
          ?
        </button>
      </header>

      <div className="workspace">
        <SceneList
          builtin={builtinScenes}
          mine={mine}
          currentId={scene.id}
          onPick={openScene}
          onNew={newScene}
          onImport={importScene}
          onDelete={(id) => {
            remove(id);
            toast.show("Escena borrada");
          }}
        />

        <main className="stage-col">
          <Stage
            scene={scene}
            t={player.t}
            params={params}
            theme={theme}
            ratio={RATIO[aspect]}
            reducedMotion={reduced}
            inspector={prefs.inspector}
            focus={focus}
            showTime
          />
          <Transport player={player} timeline={timeline} onPresent={() => setPresenting(true)} />
        </main>

        <aside className="panel right">
          <div className="tabs" role="tablist">
            {(
              [
                ["controles", "Controles"],
                ["codigo", "Código"],
                ["revision", "Revisión"],
                ["notas", "Notas"],
              ] as [Panel, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={panel === key}
                onClick={() => {
                  setPanel(key);
                  set("panel", key);
                }}
              >
                {label}
                {key === "revision" && issues.length > 0 && (
                  <span className={`count ${errorCount ? "bad" : ""}`}>{issues.length}</span>
                )}
                {key === "controles" && (scene.params?.length ?? 0) > 0 && (
                  <span className="count">{scene.params?.length}</span>
                )}
              </button>
            ))}
          </div>

          {panel === "controles" && (
            <ParamsPanel
              scene={scene}
              values={params}
              onChange={(name, value) => setParams((p) => ({ ...p, [name]: value }))}
              onReset={() => setParams(defaultParams(scene))}
            />
          )}
          {panel === "codigo" && (
            <EditorPanel
              scene={scene}
              onApply={applyEdit}
              onSave={(s) => {
                save(s);
                toast.show(`"${s.title}" guardada`, "ok");
              }}
              onExport={(s) => download(JSON.stringify(s, null, 2), `${slug(s.title)}.json`, "application/json")}
            />
          )}
          {panel === "revision" && (
            <AuditPanel
              scene={scene}
              params={params}
              inspector={prefs.inspector}
              onToggleInspector={(v) => set("inspector", v)}
              onFocus={(f) => {
                player.pause();
                player.seek(f.at);
                setFocus(f.box);
              }}
              focusBox={focus}
            />
          )}
          {panel === "notas" && <NotesPanel scene={scene} t={player.t} onSeek={player.seek} />}
        </aside>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void onFile(file);
          e.target.value = "";
        }}
      />

      {helpOpen && <Shortcuts onClose={() => setHelpOpen(false)} />}
    </div>
  );
}

/** Conserva los valores de los parámetros que sobreviven a una edición. */
function pick(current: Env, scene: Scene): Env {
  const out: Env = {};
  for (const p of scene.params ?? []) {
    if (current[p.name] !== undefined) out[p.name] = current[p.name];
  }
  return out;
}

function Logo() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <path
        d="M3 18C6 6 10 20 13 11c2-6 5 2 8-3"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
