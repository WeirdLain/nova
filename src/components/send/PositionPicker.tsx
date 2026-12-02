import { useRef, type PointerEvent } from "react";
import type { CustomSpot, ScreenPosition } from "../../types";
import { positionLabel } from "../../utils/format";
import "./PositionPicker.css";

const presets: ScreenPosition[] = ["top-left", "top-right", "center", "bottom-left", "bottom-right"];

/** Endroit libre retenu d'un envoi à l'autre. */
const SPOT_KEY = "nova.position-libre";
export function loadSpot(): CustomSpot {
  try {
    const s = JSON.parse(localStorage.getItem(SPOT_KEY) ?? "null") as CustomSpot | null;
    if (s && Number.isFinite(s.x) && Number.isFinite(s.y)) return s;
  } catch {
    /* valeur par défaut */
  }
  return { x: 0.5, y: 0.3 };
}
function saveSpot(spot: CustomSpot) {
  try {
    localStorage.setItem(SPOT_KEY, JSON.stringify(spot));
  } catch {
    /* ignoré */
  }
}

/** Taille de la case par rapport à l'écran (fenêtre d'environ 420 x 320 sur un écran 1920 x 1080). */
const BOX_W = 0.22;
const BOX_H = 0.3;

interface PositionPickerProps {
  value: ScreenPosition;
  onChange: (position: ScreenPosition) => void;
  spot: CustomSpot;
  onSpotChange: (spot: CustomSpot) => void;
}

/**
 * Mini-écran : clique sur un emplacement, ou choisis « Libre » et fais glisser la case
 * où tu veux. L'endroit libre est retenu pour les prochains envois.
 */
export function PositionPicker({ value, onChange, spot, onSpotChange }: PositionPickerProps) {
  const screenRef = useRef<HTMLDivElement>(null);
  const custom = value === "custom";

  const clampSpot = (x: number, y: number): CustomSpot => ({
    x: Math.min(1 - BOX_W / 2, Math.max(BOX_W / 2, x)),
    y: Math.min(1 - BOX_H / 2, Math.max(BOX_H / 2, y)),
  });

  const moveTo = (e: PointerEvent) => {
    const rect = screenRef.current?.getBoundingClientRect();
    if (!rect) return;
    const next = clampSpot((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
    onSpotChange(next);
    saveSpot(next);
  };

  return (
    <div className="position-picker">
      <div
        ref={screenRef}
        className={`position-picker__screen ${custom ? "position-picker__screen--custom" : ""}`}
        role="radiogroup"
        aria-label="Position d'apparition"
        onPointerDown={(e) => {
          if (!custom) return;
          (e.target as Element).setPointerCapture?.(e.pointerId);
          moveTo(e);
        }}
        onPointerMove={(e) => {
          if (custom && e.buttons === 1) moveTo(e);
        }}
      >
        {custom ? (
          <span
            className="position-picker__free"
            style={{
              left: `${(spot.x - BOX_W / 2) * 100}%`,
              top: `${(spot.y - BOX_H / 2) * 100}%`,
              width: `${BOX_W * 100}%`,
              height: `${BOX_H * 100}%`,
            }}
            aria-label="Case à déplacer"
          />
        ) : (
          presets.map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={p === value}
              aria-label={positionLabel[p]}
              title={positionLabel[p]}
              className={`position-picker__spot position-picker__spot--${p} ${p === value ? "position-picker__spot--on" : ""}`}
              onClick={() => onChange(p)}
            />
          ))
        )}
      </div>
      <span className="position-picker__stand" aria-hidden="true" />
      <div className="position-picker__modes">
        <button type="button" className={`chip ${!custom ? "chip--on" : ""}`} onClick={() => custom && onChange("top-right")}>
          Emplacements
        </button>
        <button type="button" className={`chip ${custom ? "chip--on" : ""}`} onClick={() => onChange("custom")}>
          Libre
        </button>
      </div>
      <p className="position-picker__label">
        {custom ? "Fais glisser la case : l'endroit est retenu pour la prochaine fois" : `Apparaît ${positionLabel[value]}`}
      </p>
    </div>
  );
}
