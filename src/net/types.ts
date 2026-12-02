// Types des données échangées avec le serveur Nova.

export interface PublicUser {
  id: number;
  username: string;
  /** Identifiant unique à 6 caractères (affiché « #A7K92X ») */
  tag: string;
}

/** Statut vu par les amis (« invisible » apparaît « offline ») */
export type PresenceStatus = "online" | "idle" | "dnd" | "offline";

export interface Friend extends PublicUser {
  online: boolean;
  status: PresenceStatus;
}

export type Role = "owner" | "admin" | "member";

export interface GroupMember extends PublicUser {
  role: Role;
  online: boolean;
  status: PresenceStatus;
}

export interface ServerGroup {
  id: number;
  name: string;
  color: string;
  myRole: Role;
  members: GroupMember[];
  /** Invitations envoyées, pas encore acceptées */
  pending: PublicUser[];
}

export interface Requests {
  incoming: { id: number; user: PublicUser }[];
  outgoing: { id: number; user: PublicUser }[];
  groupInvites: { id: number; groupId: number; groupName: string; groupColor: string; from: PublicUser }[];
}

/** Description d'un fichier envoyé (le fichier lui-même voyage en binaire). */
export interface PartInfo {
  mime: string;
  width?: number;
  height?: number;
  duration?: number;
}

export interface SendResult {
  /** Identifiant de l'envoi (pour suivre les accusés reçu / affiché) */
  sendId: string;
  /** État initial pour chaque destinataire : transmis, conservé ou hors ligne */
  recipients: { id: number; username: string; status: "sent" | "queued" | "offline" | "declined" }[];
  /** Le média n'a pas pu être conservé (file du serveur pleine…) */
  queueNote: string | null;
}

/** Description d'un envoi, telle qu'elle part au serveur (champ « meta »). */
export interface SendMeta {
  friendIds: number[];
  groupIds: number[];
  media: PartInfo;
  audio?: PartInfo;
  text?: import("../types").TextOverlay;
  position: import("../types").ScreenPosition;
  /** Position libre (si position = « custom ») */
  spot?: import("../types").CustomSpot;
  durationMs: number;
  volume: number;
  muted: boolean;
  /** Conserver temporairement le média pour les destinataires hors ligne */
  keepOffline: boolean;
  /** Envoi chiffré de bout en bout (le fichier envoyé est alors illisible pour le serveur) */
  encrypted?: Envelope;
}

/** Enveloppe de chiffrement : la clé du contenu, chiffrée pour chaque appareil destinataire. */
export interface Envelope {
  v: 1;
  /** Appareil de l'expéditeur */
  dev: string;
  /** Vecteur d'initialisation du contenu (base64) */
  iv: string;
  /** Contenu chiffré (messages uniquement ; pour un média, c'est le fichier envoyé) */
  ct?: string;
  /** Pour chaque appareil destinataire : clé du contenu chiffrée (« iv.clé » en base64) */
  keys: Record<string, string>;
}

/** En-tête d'un média reçu (trame binaire : en-tête JSON + fichier + son éventuel). */
export interface MediaHeader {
  type: "media";
  sendId: string;
  /** Envoi chiffré : tout le reste est dans le contenu chiffré */
  encrypted?: Envelope;
  /** Heure d'envoi (secondes) : un média conservé peut arriver plus tard */
  sentAt: number;
  from: PublicUser;
  media: PartInfo & { size: number };
  audio: (PartInfo & { size: number }) | null;
  text: import("../types").TextOverlay | null;
  position: import("../types").ScreenPosition;
  spot?: import("../types").CustomSpot | null;
  durationMs: number;
  volume: number;
  muted: boolean;
}

/** Notifications reçues en temps réel (messages texte). */
export type ServerEvent =
  | { type: "ready"; user: PublicUser }
  | { type: "friends" }
  | { type: "groups" }
  | { type: "presence"; userId: number; online: boolean; status?: PresenceStatus }
  /** Administrateur uniquement : nombre d'inscriptions à valider */
  | { type: "admin"; pending: number }
  /** Accusé d'un destinataire pour un de mes envois */
  | { type: "receipt"; sendId: string; userId: number; status: import("./outbox").DeliveryStatus }
  | { type: "pong" }
  /** Messagerie */
  | ChatEvent
  | { type: "chat-ack"; id: string; sentAt: number }
  | { type: "chat-delivered"; id: string; userId: number }
  | { type: "chat-error"; id: string; error: string }
  | { type: "error"; error: string };

/** Message reçu (ou envoyé depuis un autre de mes appareils, avec « mine ») */
export interface ChatEvent {
  type: "chat";
  id: string;
  from: PublicUser;
  groupId: number | null;
  /** Message en clair (ancien format ou destinataire sans clé) */
  text?: string;
  /** Message chiffré de bout en bout */
  enc?: Envelope;
  /** Secondes */
  sentAt: number;
  mine?: boolean;
  to?: { userId?: number; groupId?: number };
}
