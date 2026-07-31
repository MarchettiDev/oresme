import { useMemo, useState } from "react";
import { byCategory } from "@/scenes";
import type { Scene } from "@/oresme/types";

interface Props {
  builtin: Scene[];
  mine: Scene[];
  currentId: string;
  onPick: (scene: Scene) => void;
  onNew: () => void;
  onImport: () => void;
  onDelete: (id: string) => void;
}

const matches = (scene: Scene, q: string) =>
  !q ||
  `${scene.title} ${scene.description ?? ""} ${scene.category ?? ""}`.toLowerCase().includes(q.toLowerCase());

export default function SceneList({ builtin, mine, currentId, onPick, onNew, onImport, onDelete }: Props) {
  const [q, setQ] = useState("");

  const groups = useMemo(() => byCategory(builtin.filter((s) => matches(s, q))), [builtin, q]);
  const mineFiltered = useMemo(() => mine.filter((s) => matches(s, q)), [mine, q]);

  return (
    <aside className="panel left">
      <div className="panel-head">
        <input
          className="field"
          placeholder="Buscar escena…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Buscar escena"
        />
      </div>
      <div className="panel-body">
        <div className="row" style={{ marginBottom: 14 }}>
          <button className="btn primary" onClick={onNew} style={{ flex: 1 }}>
            + Nueva
          </button>
          <button className="btn" onClick={onImport} title="Importar un .json de escena">
            Importar
          </button>
        </div>

        {mineFiltered.length > 0 && (
          <div className="scene-group">
            <h3>Mis escenas</h3>
            {mineFiltered.map((s) => (
              <div key={s.id} className="row" style={{ gap: 2 }}>
                <button
                  className="scene-item"
                  aria-current={s.id === currentId}
                  aria-label={s.title}
                  onClick={() => onPick(s)}
                  style={{ flex: 1 }}
                >
                  <strong>{s.title}</strong>
                  <span>{s.description ?? `${s.steps.length} pasos`}</span>
                </button>
                <button
                  className="btn ghost icon danger"
                  title={`Borrar "${s.title}"`}
                  aria-label={`Borrar ${s.title}`}
                  onClick={() => onDelete(s.id)}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        {groups.map(([category, scenes]) => (
          <div className="scene-group" key={category}>
            <h3>{category}</h3>
            {scenes.map((s) => (
              <button
                key={s.id}
                className="scene-item"
                aria-current={s.id === currentId}
                aria-label={s.title}
                onClick={() => onPick(s)}
              >
                <strong>{s.title}</strong>
                <span>{s.description}</span>
              </button>
            ))}
          </div>
        ))}

        {groups.length === 0 && mineFiltered.length === 0 && (
          <p className="hint">Sin resultados para “{q}”.</p>
        )}
      </div>
    </aside>
  );
}
