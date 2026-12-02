// Pont entre l'interface et Rust pour les fenêtres flottantes.
// Tout ce qui touche aux vraies fenêtres Windows passe par ce fichier.
import { invoke, isTauri } from "@tauri-apps/api/core";
import type { CustomSpot, MediaItem, PopupContent, ScreenPosition } from "../types";

/** Taille maximale d'une fenêtre flottante (pixels logiques). */
const MAX_BOX = { corner: { w: 420, h: 320 }, center: { w: 640, h: 480 } };
const MONITOR_KEY = "nova.ecran";

export interface MonitorInfo {
  index: number;
  name: string;
  width: number;
  height: number;
  scaleFactor: number;
  primary: boolean;
}

export const nativeAvailable = isTauri;

/** Taille de la fenêtre : le contenu garde ses proportions dans la boîte maximale. */
function windowSize(item: MediaItem, position: ScreenPosition, factor = 1) {
  const box = position === "center" ? MAX_BOX.center : MAX_BOX.corner;
  const w = item.width ?? 4;
  const h = item.height ?? 3;
  const scale = Math.min(box.w / w, box.h / h) * factor;
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

/** Écran choisi dans les paramètres (sinon : écran principal). */
export function getPreferredMonitor(): number | undefined {
  try {
    const v = localStorage.getItem(MONITOR_KEY);
    return v === null ? undefined : Number(v);
  } catch {
    return undefined;
  }
}

export function setPreferredMonitor(index: number | undefined) {
  try {
    if (index === undefined) localStorage.removeItem(MONITOR_KEY);
    else localStorage.setItem(MONITOR_KEY, String(index));
  } catch {
    /* stockage indisponible : on garde l'écran principal */
  }
}

export async function listMonitors(): Promise<MonitorInfo[]> {
  if (!isTauri()) return [];
  return invoke<MonitorInfo[]>("list_monitors");
}

/** Ouvre une vraie fenêtre flottante sur le bureau. */
export async function showNativePopup(options: {
  media: MediaItem;
  content: PopupContent;
  position: ScreenPosition;
  durationSec: number;
  /** Pour la position « custom » */
  spot?: CustomSpot;
  /** Taille choisie dans Paramètres (petite 0.7, moyenne 1, grande 1.4) */
  scale?: number;
}): Promise<void> {
  if (!isTauri()) throw new Error("Les fenêtres flottantes fonctionnent uniquement dans l'application Windows.");
  const { width, height } = windowSize(options.media, options.position, options.scale);
  await invoke("show_popup", {
    request: {
      content: options.content,
      position: options.position,
      durationMs: Math.round(options.durationSec * 1000),
      width,
      height,
      monitor: getPreferredMonitor(),
      customX: options.spot?.x,
      customY: options.spot?.y,
    },
  });
}
