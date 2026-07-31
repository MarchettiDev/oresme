import { Fragment, useEffect } from "react";

const KEYS: [string, string][] = [
  ["Espacio", "Reproducir / pausar"],
  ["← →", "Mover 0.1 s"],
  ["Shift + ← →", "Saltar al bloque anterior / siguiente"],
  ["Home / End", "Ir al principio / al final"],
  ["R", "Reiniciar desde cero"],
  ["F", "Modo presentación"],
  ["I", "Ver cajas de los trazos (inspector)"],
  ["G", "Grabar video WebM"],
  ["P", "Exportar PNG del frame actual"],
  ["S", "Exportar SVG del frame actual"],
  ["C", "Copiar enlace para compartir"],
  ["1 – 4", "Cambiar relación de aspecto"],
  ["?", "Esta ayuda"],
];

export default function Shortcuts({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Atajos de teclado">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Atajos</h2>
        <p className="hint">Todo lo que se hace con el mouse tiene tecla. Para presentar, esto es lo importante.</p>
        <div className="kbd-grid">
          {KEYS.map(([k, d]) => (
            <Fragment key={k}>
              <kbd>{k}</kbd>
              <span>{d}</span>
            </Fragment>
          ))}
        </div>
        <div className="row" style={{ marginTop: 20, justifyContent: "flex-end" }}>
          <button className="btn primary" onClick={onClose}>
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
