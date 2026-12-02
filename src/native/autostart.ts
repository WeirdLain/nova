// Lancement de Nova avec Windows (Nova démarre alors caché, près de l'horloge).
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";
import { nativeAvailable } from "./popups";

const INIT_KEY = "nova.demarrage-auto-initialise";

export async function getAutostart(): Promise<boolean> {
  return nativeAvailable() ? isEnabled() : false;
}

export async function setAutostart(on: boolean): Promise<void> {
  if (!nativeAvailable()) return;
  await (on ? enable() : disable());
}

/**
 * Premier lancement : le démarrage avec Windows est activé par défaut (sinon un ami qui a
 * fermé Nova ne reçoit plus rien). Il se désactive dans Paramètres > Général.
 */
export async function initAutostartOnce(): Promise<void> {
  // Version de développement : ne rien inscrire dans Windows
  if (!nativeAvailable() || import.meta.env.DEV) return;
  try {
    if (localStorage.getItem(INIT_KEY)) return;
    await enable();
    localStorage.setItem(INIT_KEY, "1");
  } catch {
    /* réglage impossible : sans conséquence, l'utilisateur peut l'activer à la main */
  }
}
