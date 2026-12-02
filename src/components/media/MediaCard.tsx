import type { MediaItem } from "../../types";
import { kindLabel } from "../../utils/format";
import { Icon } from "../ui/Icon";
import { MediaThumb } from "./MediaThumb";
import "./MediaCard.css";

interface MediaCardProps {
  item: MediaItem;
  /** Clic sur l'aperçu */
  onSelect: () => void;
  onToggleFavorite?: () => void;
  onDelete?: () => void;
  /** Contenu choisi (dans le studio) */
  selected?: boolean;
  compact?: boolean;
  /** Sons : en cours d'écoute */
  playing?: boolean;
  /** Texte affiché au survol (« Envoyer », « Écouter »…) */
  hoverLabel?: string;
}

/** Carte de contenu : aperçu réel, nom, favori, suppression. */
export function MediaCard({
  item,
  onSelect,
  onToggleFavorite,
  onDelete,
  selected = false,
  compact = false,
  playing = false,
  hoverLabel = "Envoyer",
}: MediaCardProps) {
  return (
    <div className={`media-card ${selected ? "media-card--selected" : ""} ${compact ? "media-card--compact" : ""}`}>
      <button type="button" className="media-card__main" onClick={onSelect} title={item.title}>
        <MediaThumb item={item} play={!compact} playing={playing} />
        <span className="media-card__kind">{kindLabel[item.kind]}</span>
        {!compact && <span className="media-card__send">{hoverLabel}</span>}
        {selected && (
          <span className="media-card__check">
            <Icon name="check" size={14} strokeWidth={3} />
          </span>
        )}
      </button>
      {!compact && (
        <div className="media-card__footer">
          <span className="media-card__title truncate" title={item.title}>
            {item.title}
          </span>
          {onToggleFavorite && (
            <button
              type="button"
              className={`media-card__icon ${item.favorite ? "media-card__icon--fav" : ""}`}
              onClick={onToggleFavorite}
              aria-label={item.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
              title={item.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
            >
              <Icon name="star" size={15} />
            </button>
          )}
          {onDelete && (
            <button type="button" className="media-card__icon media-card__icon--delete" onClick={onDelete} aria-label="Supprimer" title="Supprimer de la bibliothèque">
              <Icon name="trash" size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
