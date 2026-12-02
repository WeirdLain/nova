import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "./Icon";
import "./Toast.css";

type ToastKind = "success" | "info" | "error";

interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
  leaving: boolean;
}

type Notify = (message: string, kind?: ToastKind) => void;

const ToastContext = createContext<Notify>(() => {});

const icons: Record<ToastKind, IconName> = { success: "check", info: "info", error: "x" };
const DURATION = 3200;
const EXIT = 220;

let nextId = 1;

/** Fournit la fonction `notify` à toute l'application (notifications visuelles en bas à droite). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), EXIT);
  }, []);

  const notify = useCallback<Notify>(
    (message, kind = "success") => {
      const id = nextId++;
      setToasts((list) => [...list.slice(-3), { id, kind, message, leaving: false }]);
      setTimeout(() => dismiss(id), DURATION);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={notify}>
      {children}
      {createPortal(
        <div className="toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast toast--${t.kind} ${t.leaving ? "toast--leaving" : ""}`}>
              <span className="toast__icon">
                <Icon name={icons[t.kind]} size={14} strokeWidth={2.4} />
              </span>
              <span className="toast__message">{t.message}</span>
              <button type="button" className="toast__close" onClick={() => dismiss(t.id)} aria-label="Fermer">
                <Icon name="x" size={14} />
              </button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): Notify {
  return useContext(ToastContext);
}
