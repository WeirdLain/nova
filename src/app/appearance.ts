// Apparence de la fenêtre principale : thème, couleur d'accent, taille et densité.
// Enregistrée sur ce PC et appliquée avant le premier affichage (pas de flash de couleur).
import { useSyncExternalStore } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";

export type ThemeId = "system" | "dark" | "midnight" | "light";

export interface Appearance {
  theme: ThemeId;
  accent: string;
  /** Taille de l'interface en pourcentage */
  zoom: number;
  compact: boolean;
}

export const ACCENTS = ["#7c6cff", "#4ea8ff", "#3dd6c6", "#3ccf8e", "#f5b544", "#f2555a", "#e46bd1"];
export const ZOOM_MIN = 80;
export const ZOOM_MAX = 130;

const KEY = "nova.apparence";
const DEFAULTS: Appearance = { theme: "dark", accent: ACCENTS[0], zoom: 100, compact: false };

function load(): Appearance {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Appearance>;
    const theme = (["system", "dark", "midnight", "light"] as const).find((t) => t === raw.theme) ?? DEFAULTS.theme;
    const accent = typeof raw.accent === "string" && /^#[0-9a-f]{6}$/i.test(raw.accent) ? raw.accent : DEFAULTS.accent;
    const zoom = Number.isFinite(raw.zoom) ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number(raw.zoom))) : DEFAULTS.zoom;
    return { theme, accent, zoom, compact: raw.compact === true };
  } catch {
    return DEFAULTS;
  }
}

let current = load();
const listeners = new Set<() => void>();
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

function apply() {
  const root = document.documentElement;
  const theme = current.theme === "system" ? (systemDark.matches ? "dark" : "light") : current.theme;
  root.dataset.theme = theme;
  root.dataset.density = current.compact ? "compact" : "normal";
  root.style.setProperty("--accent", current.accent);
  // Zoom natif de la fenêtre (comme Ctrl +) : la mise en page reste juste à toutes les tailles
  if (isTauri()) getCurrentWebview().setZoom(current.zoom / 100).catch(() => {});
  else root.style.zoom = current.zoom === 100 ? "" : String(current.zoom / 100);
}

/** À appeler une fois au démarrage de la fenêtre principale. */
export function initAppearance() {
  apply();
  // Thème « Système » : suit Windows en direct
  systemDark.addEventListener("change", () => current.theme === "system" && apply());
}

export function setAppearance(patch: Partial<Appearance>) {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* ignoré */
  }
  apply();
  listeners.forEach((l) => l());
}

export function useAppearance(): Appearance {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
