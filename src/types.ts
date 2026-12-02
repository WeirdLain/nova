// Types partagés par toute l'interface.

export type PageId = "home" | "library" | "friends" | "messages" | "settings" | "admin";

export type Status = "online" | "idle" | "dnd" | "offline";

/* ---------- Contenus (cœur de l'application) ---------- */

export type MediaKind = "gif" | "image" | "video" | "audio";

/** Contenus visuels (envoyables) ; l'audio sert de son associé à un GIF ou une image. */
export type VisualKind = Exclude<MediaKind, "audio">;

export interface MediaItem {
  id: string;
  title: string;
  kind: MediaKind;
  size: string;
  addedAt: string; // ISO
  favorite?: boolean;
  /** Adresse locale du fichier, utilisable dans <img>, <video> ou <audio> */
  url: string;
  /** Dimensions en pixels (images, GIF, vidéos) */
  width?: number;
  height?: number;
  /** Durée en secondes (vidéos, sons) */
  duration?: number;
}

/** Texte posé par-dessus un contenu. Position en % du cadre (centre du texte). */
export interface TextOverlay {
  text: string;
  x: number;
  y: number;
  /** Taille en % de la largeur du contenu */
  size: number;
  style: "shadow" | "outline";
  color: string;
}

/** Endroit de l'écran du destinataire où le contenu apparaît. */
export type ScreenPosition = "top-left" | "top-right" | "center" | "bottom-left" | "bottom-right" | "custom";

/** Position libre : centre du contenu, en proportion de l'écran (0 à 1). */
export interface CustomSpot {
  x: number;
  y: number;
}

/** Destinataires choisis (identifiants du serveur) */
export interface Recipients {
  friendIds: number[];
  groupIds: number[];
}

/** Ce qu'affiche une fenêtre flottante (transmis à Rust puis à la fenêtre). */
export interface PopupContent {
  mediaId: string;
  /** Son MP3 associé (GIF ou image) */
  audioId?: string;
  text?: TextOverlay;
  /** 0 à 100 */
  volume: number;
  muted: boolean;
  /** Nom de l'ami qui envoie (affiché discrètement sur le contenu) */
  sender?: string;
  /** Sortie audio choisie dans Paramètres > Audio */
  sinkId?: string;
  /** Jouer le petit son d'arrivée */
  arrivalSound?: boolean;
}
