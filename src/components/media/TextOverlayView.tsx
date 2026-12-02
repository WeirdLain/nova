import type { PointerEvent as ReactPointerEvent } from "react";
import type { TextOverlay } from "../../types";
import "./TextOverlayView.css";

interface TextOverlayViewProps {
  overlay: TextOverlay;
  /** Mode édition : le texte peut être déplacé à la souris */
  onPointerDown?: (e: ReactPointerEvent<HTMLSpanElement>) => void;
  dragging?: boolean;
}

/**
 * Texte posé sur un contenu. La taille est exprimée en % de la largeur du cadre (unité cqw),
 * donc le rendu est identique dans l'éditeur, l'aperçu et la fenêtre flottante.
 */
export function TextOverlayView({ overlay, onPointerDown, dragging }: TextOverlayViewProps) {
  if (!overlay.text.trim()) return null;
  return (
    <span
      className={`text-overlay text-overlay--${overlay.style} ${onPointerDown ? "text-overlay--editable" : ""} ${dragging ? "text-overlay--dragging" : ""}`}
      style={{
        left: `${overlay.x}%`,
        top: `${overlay.y}%`,
        fontSize: `${overlay.size}cqw`,
        color: overlay.color,
      }}
      onPointerDown={onPointerDown}
    >
      {overlay.text}
    </span>
  );
}
