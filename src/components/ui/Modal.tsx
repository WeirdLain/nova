import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import "./Modal.css";

interface ModalProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children?: ReactNode;
  /** Boutons du bas de la fenêtre. */
  footer?: ReactNode;
  size?: "md" | "lg";
  /** Faux : pas de croix ni de fermeture par Échap ou clic sur le fond (choix obligatoire) */
  closable?: boolean;
}

/** Fenêtre modale : se ferme avec Échap, la croix ou un clic sur le fond. */
export function Modal({ open, title, description, onClose, children, footer, size = "md", closable = true }: ModalProps) {
  useEffect(() => {
    if (!open || !closable) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, closable]);

  if (!open) return null;

  return createPortal(
    <div className="modal__backdrop" onMouseDown={closable ? onClose : undefined}>
      <div
        className={`modal modal--${size}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal__header">
          <div>
            <h2 className="modal__title">{title}</h2>
            {description && <p className="modal__description">{description}</p>}
          </div>
          {closable && (
            <Button variant="ghost" size="sm" icon="x" iconOnly onClick={onClose}>
              Fermer
            </Button>
          )}
        </div>
        {children && <div className="modal__body">{children}</div>}
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
