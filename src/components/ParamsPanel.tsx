import { formatNumber } from "@/oresme/expr";
import type { Env, Scene } from "@/oresme/types";

interface Props {
  scene: Scene;
  values: Env;
  onChange: (name: string, value: number) => void;
  onReset: () => void;
}

/**
 * Sliders de la escena. En las escenas de matemática esto ES el contenido:
 * mover `m` y ver girar la recta explica más que cualquier párrafo.
 */
export default function ParamsPanel({ scene, values, onChange, onReset }: Props) {
  const params = scene.params ?? [];

  if (params.length === 0) {
    return (
      <div className="panel-body">
        <p className="hint">
          Esta escena no tiene parámetros. Agregá un bloque <code className="mono">params</code> en la pestaña
          Código y aparecen acá como sliders, listos para usar dentro de cualquier expresión.
        </p>
      </div>
    );
  }

  return (
    <div className="panel-body">
      {params.map((p) => {
        const value = values[p.name] ?? p.value;
        return (
          <div className="param" key={p.name}>
            <div className="param-head">
              <b>{p.label ?? p.name}</b>
              <code>
                {p.name} = {formatNumber(value)}
                {p.unit ?? ""}
              </code>
            </div>
            <input
              type="range"
              min={p.min}
              max={p.max}
              step={p.step ?? (p.max - p.min) / 100}
              value={value}
              aria-label={p.label ?? p.name}
              onChange={(e) => onChange(p.name, Number(e.target.value))}
            />
            <div className="row" style={{ justifyContent: "space-between" }}>
              <span className="faint mono" style={{ fontSize: 11 }}>
                {formatNumber(p.min)}
              </span>
              <span className="faint mono" style={{ fontSize: 11 }}>
                {formatNumber(p.max)}
              </span>
            </div>
          </div>
        );
      })}
      <button className="btn" onClick={onReset} style={{ width: "100%", marginTop: 6 }}>
        Volver a los valores originales
      </button>
      <p className="hint" style={{ marginTop: 14 }}>
        Los parámetros se usan dentro de cualquier expresión: <code className="mono">"m*x + b"</code>, y también en
        los textos con <code className="mono">{"${m|2}"}</code> (el número después de la barra son los decimales).
      </p>
    </div>
  );
}
