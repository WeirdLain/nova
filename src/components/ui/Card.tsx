import type { HTMLAttributes, ReactNode } from "react";
import "./Card.css";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
  action?: ReactNode;
  /** Ajoute un effet de survol (pour les cartes cliquables). */
  interactive?: boolean;
  padded?: boolean;
}

export function Card({
  title,
  action,
  interactive = false,
  padded = true,
  className = "",
  children,
  ...rest
}: CardProps) {
  const classes = ["card", interactive ? "card--interactive" : "", padded ? "card--padded" : "", className]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={classes} {...rest}>
      {(title || action) && (
        <div className="card__header">
          {title && <h3 className="card__title">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}
