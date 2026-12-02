// Mises à jour de Nova : un seul état partagé entre le bandeau (en bas de l'écran) et
// Paramètres > Général. Le fichier téléchargé est vérifié avec la clé publique intégrée à
// l'application : une mise à jour non signée par la clé de l'auteur est refusée.
import { useSyncExternalStore } from "react";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { nativeAvailable } from "./popups";

/** Mises à jour automatiques activées (version privée : VITE_NOVA_UPDATES=1 dans .env.local). */
export const updatesEnabled = (): boolean => nativeAvailable() && import.meta.env.VITE_NOVA_UPDATES === "1";

export interface UpdateState {
  update: Update | null;
  checking: boolean;
  /** Pourcentage téléchargé, null hors téléchargement */
  progress: number | null;
  error: string | null;
  /** Dernière vérification réussie (millisecondes) */
  checkedAt: number | null;
  /** Bandeau fermé avec « Plus tard » */
  dismissed: boolean;
}

let state: UpdateState = { update: null, checking: false, progress: null, error: null, checkedAt: null, dismissed: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<UpdateState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

export function useUpdates(): UpdateState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** Demande au serveur s'il existe une version plus récente. Renvoie vrai si oui. */
export async function checkForUpdate(): Promise<boolean> {
  if (!updatesEnabled() || state.checking || state.progress !== null) return !!state.update;
  set({ checking: true, error: null });
  try {
    const update = await check();
    set({ update, checking: false, checkedAt: Date.now(), dismissed: false });
    return !!update;
  } catch (e) {
    set({ checking: false, error: e instanceof Error ? e.message : String(e) });
    return false;
  }
}

/** Télécharge, installe puis relance Nova. */
export async function installUpdate(): Promise<void> {
  const update = state.update;
  if (!update || state.progress !== null) return;
  set({ progress: 0, error: null });
  let total = 0;
  let done = 0;
  try {
    await update.downloadAndInstall((e) => {
      if (e.event === "Started") total = e.data.contentLength ?? 0;
      if (e.event === "Progress") {
        done += e.data.chunkLength;
        if (total) set({ progress: Math.round((done / total) * 100) });
      }
    });
    await relaunch();
  } catch (e) {
    set({ progress: null, error: e instanceof Error ? e.message : String(e) });
  }
}

export const dismissUpdate = () => set({ dismissed: true });
