// Préparation des fichiers pour l'envoi, et réception d'un contenu envoyé par un ami.
// Les fichiers voyagent en binaire (pas de base64) : moins de données, moins de mémoire.
import { getPrefs, sizeFactor } from "../app/prefs";
import { showNativePopup, nativeAvailable } from "../native/popups";
import type { CustomSpot, MediaKind, ScreenPosition, TextOverlay } from "../types";
import { storedToMedia } from "../utils/importMedia";
import { libraryStore, type StoredMedia } from "../utils/libraryStore";
import { decryptFrom, encryptFor } from "./e2e";
import type { Envelope, MediaHeader, PartInfo, PublicUser } from "./types";

/** Contenu reçu prêt à afficher (rien n'est gardé après son affichage). */
interface ReceivedItem {
  from: PublicUser;
  /** Millisecondes */
  receivedAt: number;
  sentAt: number;
  kind: MediaKind;
  mime: string;
  blob: Blob;
  audio?: { blob: Blob; mime: string };
  width?: number;
  height?: number;
  duration?: number;
  text?: TextOverlay;
  position: ScreenPosition;
  spot?: CustomSpot;
  durationMs: number;
  volume: number;
  muted: boolean;
}


// L'historique « Reçus » (0.4.0) a été retiré : sa base locale est supprimée.
try {
  indexedDB.deleteDatabase("recus");
} catch {
  /* ignoré */
}

/** Taille maximale acceptée par le serveur pour un média (réglage par défaut du serveur). */
export const MAX_SEND_BYTES = 8 * 1024 * 1024;
/** Les contenus reçus sont effacés du stockage local peu après leur affichage. */
const RECEIVED_KEEP_MS = 20_000;

function mimeOf(item: StoredMedia): string {
  if (item.blob.type) return item.blob.type;
  return item.kind === "audio" ? "audio/mpeg" : item.kind === "gif" ? "image/gif" : "application/octet-stream";
}

/** Fichier de la bibliothèque → fichier brut + description, prêts à partir. */
export async function prepareForSend(id: string): Promise<{ blob: Blob; info: PartInfo }> {
  const item = await libraryStore.get(id);
  if (!item) throw new Error("Contenu introuvable dans la bibliothèque");
  if (item.blob.size > MAX_SEND_BYTES) {
    throw new Error(`Fichier trop volumineux pour l'envoi (${Math.round(MAX_SEND_BYTES / 1024 / 1024)} Mo maximum)`);
  }
  const mime = mimeOf(item);
  return {
    blob: item.blob.type === mime ? item.blob : new Blob([item.blob], { type: mime }),
    info: { mime, width: item.width, height: item.height, duration: item.duration },
  };
}

/**
 * Trame binaire reçue du serveur :
 * [taille de l'en-tête : 4 octets][en-tête JSON][fichier][son éventuel]
 */
export function parseMediaFrame(buffer: ArrayBuffer): { header: MediaHeader; media: Blob; audio?: Blob } {
  const view = new DataView(buffer);
  const headLen = view.getUint32(0);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headLen))) as MediaHeader;
  let offset = 4 + headLen;
  const media = new Blob([new Uint8Array(buffer, offset, header.media.size)], { type: header.media.mime });
  offset += header.media.size;
  const audio = header.audio ? new Blob([new Uint8Array(buffer, offset, header.audio.size)], { type: header.audio.mime }) : undefined;
  return { header, media, audio };
}

function kindOf(mime: string): MediaKind {
  if (mime === "image/gif") return "gif";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "image";
}

async function storeTemporary(id: string, blob: Blob, info: PartInfo, title: string): Promise<StoredMedia> {
  const item: StoredMedia = {
    id,
    title,
    kind: kindOf(info.mime),
    size: "",
    addedAt: new Date().toISOString(),
    favorite: false,
    blob,
    width: info.width,
    height: info.height,
    duration: info.duration,
    temporary: true,
  };
  await libraryStore.put(item);
  return item;
}

/** Contenu gardé pendant qu'on était hors ligne : « · il y a 2 h » */
function lateLabel(sentAt: number | undefined): string {
  if (!sentAt) return "";
  const min = Math.round((Date.now() / 1000 - sentAt) / 60);
  if (min < 2) return "";
  return min < 60 ? ` · il y a ${min} min` : ` · il y a ${Math.round(min / 60)} h`;
}

/** Affiche un contenu reçu dans une fenêtre flottante. */
async function displayReceived(item: ReceivedItem): Promise<void> {
  if (!nativeAvailable()) throw new Error("Les fenêtres flottantes fonctionnent uniquement dans l'application Windows.");
  const prefs = getPrefs();
  const stamp = `recu-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const info = { mime: item.mime, width: item.width, height: item.height, duration: item.duration };
  const media = await storeTemporary(stamp, item.blob, info, `De ${item.from.username}`);
  const audio = item.audio ? await storeTemporary(`${stamp}-son`, item.audio.blob, { mime: item.audio.mime }, "son") : undefined;

  await showNativePopup({
    media: storedToMedia(media),
    // « Imposer ma position » (Paramètres) remplace le choix de l'expéditeur
    position: prefs.forcePosition ? prefs.position : item.position,
    spot: prefs.forcePosition ? prefs.spot : item.spot,
    durationSec: item.durationMs / 1000,
    scale: sizeFactor[prefs.size],
    content: {
      mediaId: media.id,
      audioId: audio?.id,
      text: item.text,
      // Paramètres > Audio : volume relatif, son toujours coupé, sortie, son d'arrivée
      volume: Math.round((item.volume * prefs.receiveVolume) / 100),
      muted: item.muted || prefs.alwaysMute || prefs.receiveVolume === 0,
      sender: item.from.username + lateLabel(item.sentAt / 1000),
      sinkId: prefs.outputDevice || undefined,
      arrivalSound: prefs.arrivalSound && !prefs.alwaysMute,
    },
  });

  setTimeout(() => {
    libraryStore.remove(media.id).catch(() => {});
    if (audio) libraryStore.remove(audio.id).catch(() => {});
  }, item.durationMs + RECEIVED_KEEP_MS);
}

/**
 * Un ami nous envoie un contenu : il est affiché par-dessus tout, sauf en « ne pas déranger »
 * ou si l'affichage est désactivé (il n'est alors pas gardé). Renvoie vrai s'il a été affiché.
 */
export async function receiveMedia(
  header: MediaHeader,
  mediaBlob: Blob,
  audioBlob: Blob | undefined,
  ctx: { doNotDisturb: boolean },
): Promise<boolean> {
  const show = nativeAvailable() && !ctx.doNotDisturb && getPrefs().showOnScreen;
  if (!show) return false;
  const item: ReceivedItem = {
    from: header.from,
    receivedAt: Date.now(),
    sentAt: (header.sentAt ?? Date.now() / 1000) * 1000,
    kind: kindOf(header.media.mime),
    mime: header.media.mime,
    blob: mediaBlob,
    audio: audioBlob && header.audio ? { blob: audioBlob, mime: header.audio.mime } : undefined,
    width: header.media.width,
    height: header.media.height,
    duration: header.media.duration,
    text: header.text ?? undefined,
    position: header.position,
    spot: header.spot ?? undefined,
    durationMs: header.durationMs,
    volume: header.volume,
    muted: header.muted,
  };
  await displayReceived(item);
  return true;
}

/* ---------- Médias chiffrés de bout en bout ---------- */

const ALLOWED_MEDIA = ["image/gif", "image/png", "image/jpeg", "image/webp", "video/mp4", "video/webm"];

/** Le contenu correspond-il vraiment au type annoncé ? (le serveur ne peut plus le vérifier) */
function matchesSignature(mime: string, b: Uint8Array): boolean {
  const starts = (...bytes: number[]) => bytes.every((x, i) => b[i] === x);
  switch (mime) {
    case "image/gif":
      return starts(0x47, 0x49, 0x46, 0x38);
    case "image/png":
      return starts(0x89, 0x50, 0x4e, 0x47);
    case "image/jpeg":
      return starts(0xff, 0xd8, 0xff);
    case "image/webp":
      return b.length > 12 && starts(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
    case "video/mp4":
      return b.length > 8 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70;
    case "video/webm":
      return starts(0x1a, 0x45, 0xdf, 0xa3);
    case "audio/mpeg":
      return starts(0x49, 0x44, 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);
    default:
      return false;
  }
}

/** Ce qui est chiffré avec le fichier : tout sauf l'expéditeur et les destinataires. */
interface InnerHeader {
  media: PartInfo & { size: number };
  audio: (PartInfo & { size: number }) | null;
  text: MediaHeader["text"];
  position: MediaHeader["position"];
  spot: MediaHeader["spot"];
  durationMs: number;
  volume: number;
  muted: boolean;
}

/** Assemble [taille de l'en-tête][en-tête][média][son] puis chiffre le tout. Null : envoi en clair. */
export async function sealMedia(
  owner: number,
  recipients: number[],
  inner: Omit<InnerHeader, "media" | "audio"> & { media: PartInfo; audio?: PartInfo },
  media: Blob,
  audio?: Blob,
): Promise<{ envelope: Envelope; blob: Blob } | null> {
  const mediaBytes = new Uint8Array(await media.arrayBuffer());
  const audioBytes = audio ? new Uint8Array(await audio.arrayBuffer()) : null;
  const head: InnerHeader = {
    ...inner,
    media: { ...inner.media, size: mediaBytes.length },
    audio: inner.audio && audioBytes ? { ...inner.audio, size: audioBytes.length } : null,
  };
  const json = new TextEncoder().encode(JSON.stringify(head));
  const bundle = new Uint8Array(4 + json.length + mediaBytes.length + (audioBytes?.length ?? 0));
  new DataView(bundle.buffer).setUint32(0, json.length);
  bundle.set(json, 4);
  bundle.set(mediaBytes, 4 + json.length);
  if (audioBytes) bundle.set(audioBytes, 4 + json.length + mediaBytes.length);
  // Clé de contenu aléatoire à chaque envoi ; chaque emballage de cette clé a son propre
  // vecteur d'initialisation aléatoire (AES-GCM)
  const sealed = await encryptFor(owner, recipients, "media", bundle);
  bundle.fill(0);
  return sealed && { envelope: sealed.envelope, blob: new Blob([sealed.ciphertext as BlobPart], { type: "application/octet-stream" }) };
}

/** Déchiffre un média reçu et vérifie son type réel. */
export async function openMedia(owner: number, outer: MediaHeader, cipher: Blob): Promise<{ header: MediaHeader; media: Blob; audio?: Blob }> {
  if (!outer.encrypted) throw new Error("Média non chiffré");
  const plain = await decryptFrom(owner, outer.from.id, "media", outer.encrypted, new Uint8Array(await cipher.arrayBuffer()));
  const len = new DataView(plain.buffer, plain.byteOffset).getUint32(0);
  const inner = JSON.parse(new TextDecoder().decode(plain.subarray(4, 4 + len))) as InnerHeader;
  let offset = 4 + len;
  const mediaBytes = plain.subarray(offset, offset + inner.media.size);
  offset += inner.media.size;
  const audioBytes = inner.audio ? plain.subarray(offset, offset + inner.audio.size) : null;
  if (!ALLOWED_MEDIA.includes(inner.media.mime) || !matchesSignature(inner.media.mime, mediaBytes)) {
    throw new Error("Contenu refusé : le fichier ne correspond pas au type annoncé");
  }
  if (inner.audio && (inner.audio.mime !== "audio/mpeg" || !audioBytes || !matchesSignature("audio/mpeg", audioBytes))) {
    throw new Error("Son refusé : ce n'est pas un MP3");
  }
  const header: MediaHeader = {
    ...outer,
    media: inner.media,
    audio: inner.audio,
    text: inner.text,
    position: inner.position,
    spot: inner.spot,
    durationMs: Math.min(15_000, Math.max(1_000, inner.durationMs)),
    volume: Math.min(100, Math.max(0, inner.volume)),
    muted: inner.muted,
  };
  return {
    header,
    media: new Blob([mediaBytes as BlobPart], { type: inner.media.mime }),
    audio: audioBytes ? new Blob([audioBytes as BlobPart], { type: "audio/mpeg" }) : undefined,
  };
}
