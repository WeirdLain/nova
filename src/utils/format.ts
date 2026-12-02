// Petites fonctions de mise en forme (dates, libellés).
import type { MediaKind, ScreenPosition, Status } from "../types";

const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });

export function formatTime(iso: string): string {
  return timeFmt.format(new Date(iso));
}

/** « il y a 5 min », « il y a 3 h », « hier »… */
export function formatRelative(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? "hier" : `il y a ${days} jours`;
}

/** Libellé de séparateur de jour dans une conversation. */
export function formatDay(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Aujourd'hui";
  if (d.toDateString() === yesterday.toDateString()) return "Hier";
  const label = dayFmt.format(d);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Statut d'un ami tel qu'il apparaît (un ami invisible apparaît « hors ligne »). */
export const presenceLabel: Record<Status, string> = {
  online: "En ligne",
  idle: "Absent",
  dnd: "Ne pas déranger",
  offline: "Hors ligne",
};

/** Mon propre statut (menu de la barre latérale). */
export const statusLabel: Record<Status, string> = {
  online: "En ligne",
  idle: "Absent",
  dnd: "Ne pas déranger",
  offline: "Invisible",
};

export const kindLabel: Record<MediaKind, string> = {
  gif: "GIF",
  image: "Image",
  video: "Vidéo",
  audio: "Son",
};

export const kindLabelPlural: Record<MediaKind, string> = {
  gif: "GIF",
  image: "Images",
  video: "Vidéos",
  audio: "Sons MP3",
};

/** Message résumant un import (fichiers ajoutés et refusés). */
export function importSummary(added: number, rejected: { name: string; reason: string }[]): string {
  const parts: string[] = [];
  if (added) parts.push(`${added} fichier${added > 1 ? "s" : ""} ajouté${added > 1 ? "s" : ""}`);
  if (rejected.length) parts.push(`refusé : ${rejected.map((r) => `${r.name} (${r.reason})`).join(", ")}`);
  return parts.join(" · ") || "Aucun fichier";
}

export const positionLabel: Record<ScreenPosition, string> = {
  "top-left": "en haut à gauche",
  "top-right": "en haut à droite",
  center: "au centre",
  "bottom-left": "en bas à gauche",
  "bottom-right": "en bas à droite",
  custom: "à l'endroit choisi",
};
