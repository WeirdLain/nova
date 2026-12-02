// Réglages de réception gardés sur cet ordinateur (Paramètres > Notifications).
import { useSyncExternalStore } from "react";
import type { CustomSpot, ScreenPosition } from "../types";

export interface ReceivePrefs {
  /** Afficher les contenus reçus à l'écran (sinon : seulement dans l'historique) */
  showOnScreen: boolean;
  /** Taille des fenêtres flottantes chez moi */
  size: "small" | "medium" | "large";
  /** Ignorer la position choisie par l'expéditeur */
  forcePosition: boolean;
  position: ScreenPosition;
  spot: CustomSpot;
  /** Notifications Windows quand Nova est caché ou en arrière-plan */
  notifyMessages: boolean;
  notifyRequests: boolean;
  notifyMedia: boolean;
  /** Paramètres > Audio : volume appliqué aux contenus reçus (0 à 100 % du volume choisi par l'expéditeur) */
  receiveVolume: number;
  /** Toujours couper le son des contenus reçus */
  alwaysMute: boolean;
  /** Petit son à l'apparition d'un contenu */
  arrivalSound: boolean;
  /** Sortie audio (identifiant du périphérique, vide = celle de Windows) */
  outputDevice: string;
}

const KEY = "nova.reglages-reception";
const defaults: ReceivePrefs = {
  showOnScreen: true,
  size: "medium",
  forcePosition: false,
  position: "top-right",
  spot: { x: 0.5, y: 0.3 },
  notifyMessages: true,
  notifyRequests: true,
  notifyMedia: false,
  receiveVolume: 100,
  alwaysMute: false,
  arrivalSound: false,
  outputDevice: "",
};

function load(): ReceivePrefs {
  try {
    return { ...defaults, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<ReceivePrefs>) };
  } catch {
    return defaults;
  }
}

let current = load();
const listeners = new Set<() => void>();

export function getPrefs(): ReceivePrefs {
  return current;
}

export function setPrefs(change: Partial<ReceivePrefs>) {
  current = { ...current, ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* ignoré */
  }
  listeners.forEach((l) => l());
}

export function usePrefs(): ReceivePrefs {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

/** Facteur appliqué à la taille des fenêtres flottantes. */
export const sizeFactor: Record<ReceivePrefs["size"], number> = { small: 0.7, medium: 1, large: 1.4 };
