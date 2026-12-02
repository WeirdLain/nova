import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { MediaItem, TextOverlay } from "../../types";
import { MediaFrame } from "../media/MediaFrame";
import { TextOverlayView } from "../media/TextOverlayView";
import { Button } from "../ui/Button";
import { Tabs } from "../ui/Tabs";
import "./TextEditor.css";

export const DEFAULT_TEXT: TextOverlay = { text: "", x: 50, y: 84, size: 9, style: "outline", color: "#ffffff" };

const colors = ["#ffffff", "#ffe14d", "#ff5c8a", "#4dd8ff", "#000000"];
const presets: { label: string; y: number }[] = [
  { label: "Haut", y: 14 },
  { label: "Milieu", y: 50 },
  { label: "Bas", y: 84 },
];

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

interface TextEditorProps {
  media: MediaItem;
  initial?: TextOverlay;
  onSave: (overlay: TextOverlay | undefined) => void;
  onCancel: () => void;
}

/** Éditeur de texte : saisie, déplacement à la souris, taille, style, couleur, aperçu en direct. */
export function TextEditor({ media, initial, onSave, onCancel }: TextEditorProps) {
  const [overlay, setOverlay] = useState<TextOverlay>(initial ?? DEFAULT_TEXT);
  const [dragging, setDragging] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const update = (patch: Partial<TextOverlay>) => setOverlay((o) => ({ ...o, ...patch }));

  // Déplacement du texte : la position suit le pointeur, en % du cadre
  const moveTo = (e: ReactPointerEvent) => {
    const r = frameRef.current?.getBoundingClientRect();
    if (!r) return;
    update({
      x: Math.round(clamp(((e.clientX - r.left) / r.width) * 100, 5, 95)),
      y: Math.round(clamp(((e.clientY - r.top) / r.height) * 100, 5, 95)),
    });
  };

  return (
    <div className="text-editor">
      <div
        className="text-editor__stage frame-box"
        onPointerMove={(e) => dragging && moveTo(e)}
        onPointerUp={() => setDragging(false)}
        onPointerLeave={() => setDragging(false)}
      >
        <MediaFrame ref={frameRef} item={media}>
          <TextOverlayView
            overlay={{ ...overlay, text: overlay.text || "Ton texte ici" }}
            dragging={dragging}
            onPointerDown={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
          />
        </MediaFrame>
      </div>
      <p className="text-editor__hint">Fais glisser le texte pour le placer où tu veux.</p>

      <div className="text-editor__controls">
        <label className="field">
          <span className="field__label">Texte</span>
          <textarea
            className="field__input text-editor__input"
            rows={2}
            maxLength={80}
            placeholder="Écris ton texte…"
            value={overlay.text}
            autoFocus
            onChange={(e) => update({ text: e.target.value })}
          />
        </label>

        <div className="text-editor__row">
          <span className="field__label">Taille</span>
          <input
            className="range"
            type="range"
            min={4}
            max={20}
            step={0.5}
            value={overlay.size}
            onChange={(e) => update({ size: Number(e.target.value) })}
            aria-label="Taille du texte"
          />
        </div>

        <div className="text-editor__row">
          <span className="field__label">Style</span>
          <Tabs<TextOverlay["style"]>
            value={overlay.style}
            onChange={(style) => update({ style })}
            options={[
              { value: "outline", label: "Contour" },
              { value: "shadow", label: "Ombre" },
            ]}
          />
        </div>

        <div className="text-editor__row">
          <span className="field__label">Couleur</span>
          <div className="text-editor__colors">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                className={`text-editor__color ${c === overlay.color ? "text-editor__color--on" : ""}`}
                style={{ background: c }}
                onClick={() => update({ color: c })}
                aria-label={`Couleur ${c}`}
              />
            ))}
          </div>
        </div>

        <div className="text-editor__row">
          <span className="field__label">Position</span>
          <div className="text-editor__presets">
            {presets.map((p) => (
              <Button key={p.label} size="sm" onClick={() => update({ x: 50, y: p.y })}>
                {p.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="text-editor__actions">
          {initial?.text && (
            <Button variant="danger" onClick={() => onSave(undefined)}>
              Retirer le texte
            </Button>
          )}
          <span className="text-editor__spacer" />
          <Button variant="ghost" onClick={onCancel}>
            Annuler
          </Button>
          <Button variant="primary" icon="check" onClick={() => onSave(overlay.text.trim() ? { ...overlay, text: overlay.text.trim() } : undefined)}>
            Valider le texte
          </Button>
        </div>
      </div>
    </div>
  );
}
