import type { Status } from "../../types";
import { statusLabel } from "../../utils/format";
import "./StatusDot.css";

interface StatusDotProps {
  status: Status;
  size?: number;
  /** Bordure de la couleur du fond, pour se superposer à un avatar. */
  ring?: boolean;
}

export function StatusDot({ status, size = 10, ring = false }: StatusDotProps) {
  return (
    <span
      className={`status-dot status-dot--${status} ${ring ? "status-dot--ring" : ""}`}
      style={{ width: size, height: size }}
      title={statusLabel[status]}
      role="img"
      aria-label={statusLabel[status]}
    />
  );
}
