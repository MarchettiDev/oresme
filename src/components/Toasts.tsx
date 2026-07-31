import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface Toast {
  id: number;
  text: string;
  kind: "info" | "ok" | "error";
  progress?: number;
}

interface ToastApi {
  show: (text: string, kind?: Toast["kind"]) => number;
  update: (id: number, patch: Partial<Omit<Toast, "id">>) => void;
  dismiss: (id: number) => void;
}

const Ctx = createContext<ToastApi | null>(null);

let seq = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const show = useCallback(
    (text: string, kind: Toast["kind"] = "info") => {
      const id = seq++;
      setToasts((t) => [...t, { id, text, kind }]);
      // Los avisos con progreso se cierran a mano; el resto se van solos.
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id || x.progress !== undefined)), 3800);
      return id;
    },
    [],
  );

  const update = useCallback((id: number, patch: Partial<Omit<Toast, "id">>) => {
    setToasts((t) => t.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }, []);

  const api = useMemo(() => ({ show, update, dismiss }), [show, update, dismiss]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`} onClick={() => dismiss(t.id)}>
            {t.text}
            {t.progress !== undefined && (
              <div className="progress">
                <i style={{ width: `${Math.round(t.progress * 100)}%` }} />
              </div>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useToast necesita <ToastProvider>");
  return ctx;
}
