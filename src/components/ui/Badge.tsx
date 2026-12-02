import type { ReactNode } from "react";
import "./Badge.css";

interface BadgeProps {
  children: ReactNode;
  tone?: "accent" | "danger" | "neutral" | "success" | "warning";
}

/** Petite pastille : compteur de non-lus, rôle, étiquette… */
export function Badge({ children, tone = "accent" }: BadgeProps) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}
