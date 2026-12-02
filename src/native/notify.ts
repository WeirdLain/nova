// Notifications Windows (centre de notifications), quand Nova est caché ou en arrière-plan.
import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";
import { nativeAvailable } from "./popups";

let allowed: boolean | null = null;

async function permission(): Promise<boolean> {
  if (allowed !== null) return allowed;
  allowed = await isPermissionGranted();
  if (!allowed) allowed = (await requestPermission()) === "granted";
  return allowed;
}

/** Vrai si l'utilisateur ne regarde pas Nova (fenêtre cachée, réduite ou derrière une autre). */
export function novaInBackground(): boolean {
  return document.visibilityState !== "visible" || !document.hasFocus();
}

/** Affiche une notification Windows (rien hors de l'application de bureau). */
export async function notifyWindows(title: string, body: string): Promise<void> {
  if (!nativeAvailable()) return;
  try {
    if (await permission()) sendNotification({ title, body });
  } catch (e) {
    console.error("Notification impossible", e);
  }
}
