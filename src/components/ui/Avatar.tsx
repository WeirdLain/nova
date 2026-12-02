import type { Status } from "../../types";
import { StatusDot } from "./StatusDot";
import "./Avatar.css";

interface AvatarProps {
  name: string;
  size?: number;
  status?: Status;
  /** Couleur imposée (ex. couleur d'un groupe). Sinon, déduite du nom. */
  color?: string;
  square?: boolean;
}

/** Couleur stable calculée à partir du nom : un même nom a toujours la même couleur. */
function colorFromName(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${hash} 55% 52%)`;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

export function Avatar({ name, size = 36, status, color, square = false }: AvatarProps) {
  const dotSize = Math.max(8, Math.round(size * 0.3));
  return (
    <span className="avatar" style={{ width: size, height: size }}>
      <span
        className={`avatar__img ${square ? "avatar__img--square" : ""}`}
        style={{ background: color ?? colorFromName(name), fontSize: size * 0.38 }}
        aria-hidden="true"
      >
        {initials(name)}
      </span>
      {status && (
        <span className="avatar__status">
          <StatusDot status={status} size={dotSize} ring />
        </span>
      )}
    </span>
  );
}
