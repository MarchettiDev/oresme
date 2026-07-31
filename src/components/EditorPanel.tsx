import { useEffect, useMemo, useRef, useState } from "react";
import { parseScene, type ValidationIssue } from "@/oresme/validate";
import type { Scene, Step } from "@/oresme/types";

interface Props {
  scene: Scene;
  onApply: (scene: Scene) => void;
  onSave: (scene: Scene) => void;
  onExport: (scene: Scene) => void;
}

/** Plantillas de paso: bajan la barrera de "¿y ahora qué escribo?". */
const SNIPPETS: { label: string; step: Step }[] = [
  { label: "Texto", step: { kind: "text", at: [640, 360], text: "Tu texto", size: 26 } },
  { label: "Caja", step: { kind: "box", at: [500, 300], w: 220, h: 110, label: "Bloque" } },
  { label: "Flecha", step: { kind: "arrow", from: [400, 300], to: [700, 300], label: "dato", color: "blue" } },
  { label: "Punto", step: { kind: "dot", at: [640, 360], r: 9, label: "acá" } },
  { label: "Pulso", step: { kind: "pulse", at: [640, 360], r: 20, duration: 1.4 } },
  { label: "Resalte", step: { kind: "highlight", at: [480, 260], w: 320, h: 160, label: "mirá esto" } },
  { label: "Llave", step: { kind: "bracket", from: [400, 460], to: [880, 460], label: "este tramo" } },
  { label: "Curva y=f(x)", step: { kind: "plot", frame: "g", fn: "sin(x)", color: "accent", label: "f(x)" } },
  { label: "Ejes", step: { kind: "axes", frame: "g", grid: true, numbers: true, xTick: 1, yTick: 1, xLabel: "x", yLabel: "y" } },
  { label: "Tangente", step: { kind: "tangent", frame: "g", fn: "sin(x)", at: 1, showSlope: true, triangle: true } },
  { label: "Área", step: { kind: "area", frame: "g", fn: "sin(x)", from: 0, to: 3.14, label: "área" } },
  { label: "Riemann", step: { kind: "riemann", frame: "g", fn: "sin(x)", from: 0, to: 3.14, n: 8, mode: "mid" } },
  { label: "Pausa", step: { kind: "wait", duration: 0.6 } },
  { label: "Borrar (clear)", step: { kind: "clear", tags: ["mi-grupo"], duration: 0.4 } },
];

export default function EditorPanel({ scene, onApply, onSave, onExport }: Props) {
  const [text, setText] = useState(() => JSON.stringify(scene, null, 2));
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const lastApplied = useRef(scene);

  // La escena externa manda: si cambia por otro camino, el editor la refleja.
  useEffect(() => {
    if (scene !== lastApplied.current) {
      setText(JSON.stringify(scene, null, 2));
      setIssues([]);
      lastApplied.current = scene;
    }
  }, [scene]);

  // Aplicar en vivo, con respiro para no re-parsear en cada tecla.
  useEffect(() => {
    const id = setTimeout(() => {
      const { scene: parsed, issues: found } = parseScene(text);
      setIssues(found);
      if (parsed) {
        lastApplied.current = parsed;
        onApply(parsed);
      }
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const valid = issues.length === 0;
  const parsedNow = useMemo(() => parseScene(text).scene, [text]);

  const insert = (step: Step) => {
    const current = parseScene(text).scene;
    if (!current) return;
    setText(JSON.stringify({ ...current, steps: [...current.steps, step] }, null, 2));
    requestAnimationFrame(() => {
      const el = areaRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  };

  return (
    <div className="panel-body editor">
      <div className="row wrap" style={{ marginBottom: 8 }}>
        <select
          className="field"
          style={{ flex: 1, minWidth: 130 }}
          value=""
          onChange={(e) => {
            const s = SNIPPETS.find((x) => x.label === e.target.value);
            if (s) insert(structuredClone(s.step));
            e.target.value = "";
          }}
          aria-label="Insertar paso"
          disabled={!parsedNow}
        >
          <option value="">+ Insertar paso…</option>
          {SNIPPETS.map((s) => (
            <option key={s.label} value={s.label}>
              {s.label}
            </option>
          ))}
        </select>
        <button
          className="btn"
          disabled={!parsedNow}
          onClick={() => parsedNow && setText(JSON.stringify(parsedNow, null, 2))}
          title="Reindentar el JSON"
        >
          Formatear
        </button>
      </div>

      <textarea
        ref={areaRef}
        className={`code ${valid ? "" : "invalid"}`}
        value={text}
        spellCheck={false}
        aria-label="Definición de la escena en JSON"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Tab") return;
          e.preventDefault();
          const el = e.currentTarget;
          const { selectionStart: a, selectionEnd: b } = el;
          const next = `${text.slice(0, a)}  ${text.slice(b)}`;
          setText(next);
          requestAnimationFrame(() => el.setSelectionRange(a + 2, a + 2));
        }}
      />

      <div style={{ marginTop: 8 }}>
        {issues.map((issue, i) => (
          <div className="issue" key={`${issue.path}-${i}`}>
            <code>{issue.path}</code>
            {issue.message}
          </div>
        ))}
        {valid && <p className="hint">Se aplica solo mientras escribís. Sin errores.</p>}
      </div>

      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn primary" disabled={!valid} onClick={() => onSave(scene)} style={{ flex: 1 }}>
          Guardar en mis escenas
        </button>
        <button className="btn" disabled={!valid} onClick={() => onExport(scene)}>
          .json
        </button>
      </div>
    </div>
  );
}
