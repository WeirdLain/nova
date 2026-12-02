import type { MediaItem } from "../../types";
import { Icon } from "../ui/Icon";
import "./MediaThumb.css";

interface MediaThumbProps {
  item: MediaItem;
  /** Vidéos : lecture automatique en boucle et sans son (désactivée dans les petites vignettes). */
  play?: boolean;
  /** Sons : en cours d'écoute */
  playing?: boolean;
  className?: string;
}

function formatDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds)) return "";
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Vignette d'un contenu : le fichier réel (image, GIF, vidéo) ou une vignette « son ». */
export function MediaThumb({ item, play = true, playing = false, className = "" }: MediaThumbProps) {
  return (
    <div className={`thumb thumb--${item.kind} ${className}`}>
      {item.kind === "audio" ? (
        <span className="thumb__audio">
          <Icon name={playing ? "volume" : "music"} size={28} />
        </span>
      ) : item.kind === "video" ? (
        <video className="thumb__media" src={item.url} muted loop autoPlay={play} playsInline preload="metadata" />
      ) : (
        <img className="thumb__media" src={item.url} alt={item.title} draggable={false} />
      )}
      {(item.kind === "video" || item.kind === "audio") && item.duration ? (
        <span className="thumb__duration">{formatDuration(item.duration)}</span>
      ) : null}
    </div>
  );
}
