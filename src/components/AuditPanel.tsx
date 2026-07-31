import { useMemo } from "react";
import type { Box } from "@/oresme/geometry";
import { auditScene, type Finding } from "@/oresme/layout";
import type { Env, Scene } from "@/oresme/types";

interface Props {
  scene: Scene;
  params: Env;
  inspector: boolean;
  onToggleInspector: (v: boolean) => void;
  onFocus: (finding: Finding) => void;
  focusBox: Box | null;
}

/**
 * Revisión de layout.
 *
 * Existe porque el error más caro de este tipo de gráficos no es un bug: es
 * una flecha encima de un texto que en el preview chico no se nota y en
 * pantalla completa arruina la lámina. Acá se mide en vez de confiar en el ojo.
 */
export default function AuditPanel({ scene, params, inspector, onToggleInspector, onFocus, focusBox }: Props) {
  const findings = useMemo(() => auditScene(scene, { params }), [scene, params]);
  const errors = findings.filter((f) => f.level === "error").length;

  return (
    <div className="panel-body">
      <label className="row" style={{ marginBottom: 12, cursor: "pointer" }}>
        <input type="checkbox" checked={inspector} onChange={(e) => onToggleInspector(e.target.checked)} />
        <span>Ver las cajas de cada trazo sobre el lienzo</span>
      </label>

      {findings.length === 0 ? (
        <div className="ok-badge">✓ Sin choques detectados</div>
      ) : (
        <>
          <p className="hint" style={{ marginBottom: 10 }}>
            {errors > 0 ? `${errors} problema(s) serio(s)` : "Solo advertencias"} · tocá uno para saltar al momento
            exacto.
          </p>
          {findings.map((f, i) => (
            <button
              key={`${f.steps.join()}-${i}`}
              className={`finding ${f.level}`}
              onClick={() => onFocus(f)}
              aria-pressed={focusBox === f.box}
            >
              {f.message}
              <em>
                {f.steps.join(" ↔ ")} · t = {f.at.toFixed(2)}s
              </em>
            </button>
          ))}
        </>
      )}

      <p className="label">Cómo se revisa</p>
      <ol className="note-list hint">
        <li>El lienzo acumula: se audita el final de cada bloque, que es donde se junta todo.</li>
        <li>Se comparan cajas reales de texto y trazo, no impresiones sobre un preview reducido.</li>
        <li>
          Los textos con <code className="mono">chip</code> no se reportan contra trazos: el fondo ya garantiza que
          se lean.
        </li>
        <li>Si dos cosas chocan: cambialas de carril, movelas de fila o sacá una con un paso <code className="mono">clear</code>.</li>
      </ol>
    </div>
  );
}
