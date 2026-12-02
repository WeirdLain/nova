import { forwardRef, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { MediaItem } from "../../types";
import "./MediaFrame.css";

interface MediaFrameProps {
  item: MediaItem;
  /** Vidéos : son actif et volume (0 à 100) */
  sound?: boolean;
  volume?: number;
  /** Remplir entièrement le parent (fenêtre flottante) au lieu de garder sa propre taille */
  fill?: boolean;
  onReady?: () => void;
  onError?: () => void;
  /** Éléments affichés par-dessus (texte) */
  children?: ReactNode;
  className?: string;
}

/**
 * Affiche un contenu à ses proportions réelles, sans le recadrer, aussi grand que possible
 * dans son parent (qui doit avoir la classe `frame-box`).
 * Le cadre sert de repère pour le texte (positions en %, taille en cqw).
 */
export const MediaFrame = forwardRef<HTMLDivElement, MediaFrameProps>(function MediaFrame(
  { item, sound = false, volume = 100, fill = false, onReady, onError, children, className = "" },
  ref,
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ratio, setRatio] = useState(item.width && item.height ? item.width / item.height : 4 / 3);

  useEffect(() => {
    if (videoRef.current) videoRef.current.volume = Math.min(1, Math.max(0, volume / 100));
  }, [volume]);

  return (
    <div
      ref={ref}
      className={`frame ${fill ? "frame--fill" : ""} ${className}`}
      style={fill ? undefined : ({ "--ratio": String(ratio) } as CSSProperties)}
    >
      {item.kind === "video" ? (
        <video
          ref={videoRef}
          className="frame__media"
          src={item.url}
          muted={!sound}
          autoPlay
          loop
          playsInline
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            v.volume = Math.min(1, Math.max(0, volume / 100));
            if (v.videoWidth && v.videoHeight) setRatio(v.videoWidth / v.videoHeight);
          }}
          onCanPlay={onReady}
          onError={onError}
        />
      ) : (
        <img
          className="frame__media"
          src={item.url}
          alt={item.title}
          draggable={false}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth && img.naturalHeight) setRatio(img.naturalWidth / img.naturalHeight);
            onReady?.();
          }}
          onError={onError}
        />
      )}
      {children}
    </div>
  );
});
