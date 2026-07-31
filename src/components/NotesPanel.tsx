import { buildTimeline, slideNotes } from "@/oresme/timeline";
import type { Scene } from "@/oresme/types";

interface Props {
  scene: Scene;
  t: number;
  onSeek: (t: number) => void;
}

/** Guión del orador: una nota por bloque, con salto al momento exacto. */
export default function NotesPanel({ scene, t, onSeek }: Props) {
  const { slides } = buildTimeline(scene);
  const notes = slideNotes(scene);
  const current = slides.findIndex((s) => t <= s + 1e-6);
  const hasAny = notes.some((n) => n.length > 0);

  return (
    <div className="panel-body">
      {!hasAny && (
        <p className="hint">
          Todavía no hay notas. Agregá <code className="mono">"note"</code> a cualquier paso y aparece acá y en el
          modo presentación — nunca sobre el lienzo.
        </p>
      )}
      {notes.map((group, i) => {
        if (!group.length) return null;
        const start = i === 0 ? 0 : slides[i - 1];
        return (
          <button
            key={i}
            className="finding"
            style={{
              borderLeftColor: i === current ? "var(--accent)" : "var(--line)",
              background: i === current ? "var(--accent-soft)" : "var(--surface-2)",
            }}
            onClick={() => onSeek(Math.max(0, start + 0.02))}
          >
            {group.map((n, j) => (
              <span key={j} style={{ display: "block", marginBottom: 4 }}>
                {n}
              </span>
            ))}
            <em>bloque {i + 1} · {start.toFixed(1)}s</em>
          </button>
        );
      })}
    </div>
  );
}
