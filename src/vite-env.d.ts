/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Adresse du serveur Nova proposée par défaut (ex. https://nova.example.com) */
  readonly VITE_NOVA_SERVER?: string;
  /** Adresse du panneau d'administration sur le réseau local (ex. http://192.168.1.10:8791) */
  readonly VITE_NOVA_ADMIN_URL?: string;
  /** « 1 » : mises à jour automatiques (nécessite plugins.updater dans la configuration Tauri) */
  readonly VITE_NOVA_UPDATES?: string;
  /** Développement uniquement : session de test */
  readonly VITE_NOVA_TOKEN?: string;
}
