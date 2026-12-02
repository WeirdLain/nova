// Import de fichiers depuis l'ordinateur : détection du type, vérification réelle
// (le fichier doit pouvoir être lu par WebView2), mesure des dimensions et de la durée.
import type { MediaItem, MediaKind } from "../types";
import type { StoredMedia } from "./libraryStore";

/** Formats lisibles par WebView2 (le moteur web de Windows) sans extension supplémentaire. */
export const ACCEPTED_FILES = "image/gif,image/png,image/jpeg,image/webp,video/mp4,video/webm,audio/mpeg,.mp3";
export const MAX_VIDEO_SECONDS = 15;

export interface Rejected {
  name: string;
  reason: string;
}

function detectKind(file: File): MediaKind | null {
  const name = file.name.toLowerCase();
  if (file.type === "image/gif") return "gif";
  if (["image/png", "image/jpeg", "image/webp"].includes(file.type)) return "image";
  if (["video/mp4", "video/webm"].includes(file.type)) return "video";
  if (file.type === "audio/mpeg" || name.endsWith(".mp3")) return "audio";
  return null;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}

interface Probe {
  width?: number;
  height?: number;
  duration?: number;
}

/** Charge réellement le fichier pour vérifier qu'il est lisible et le mesurer. */
function probe(file: File, kind: MediaKind): Promise<Probe> {
  const url = URL.createObjectURL(file);
  const done = <T,>(v: T) => {
    URL.revokeObjectURL(url);
    return v;
  };
  return new Promise<Probe>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("délai dépassé")), 10_000);
    const ok = (p: Probe) => {
      clearTimeout(timeout);
      resolve(done(p));
    };
    const fail = () => {
      clearTimeout(timeout);
      done(null);
      reject(new Error("illisible"));
    };
    if (kind === "gif" || kind === "image") {
      const img = new Image();
      img.onload = () => ok({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = fail;
      img.src = url;
    } else {
      const el = document.createElement(kind === "video" ? "video" : "audio");
      el.preload = "metadata";
      el.onloadedmetadata = () => {
        const v = el as HTMLVideoElement;
        ok({ duration: el.duration, width: v.videoWidth || undefined, height: v.videoHeight || undefined });
      };
      el.onerror = fail;
      el.src = url;
    }
  });
}

/** Fichiers choisis → éléments à enregistrer + fichiers refusés (avec la raison). */
export async function filesToStored(files: FileList | null): Promise<{ items: StoredMedia[]; rejected: Rejected[] }> {
  const items: StoredMedia[] = [];
  const rejected: Rejected[] = [];
  if (!files) return { items, rejected };
  const now = Date.now();

  for (const [i, file] of Array.from(files).entries()) {
    const kind = detectKind(file);
    if (!kind) {
      rejected.push({ name: file.name, reason: "format non pris en charge" });
      continue;
    }
    let info: Probe;
    try {
      info = await probe(file, kind);
    } catch {
      rejected.push({
        name: file.name,
        reason: kind === "video" ? "vidéo illisible (utilise du MP4 H.264 ou du WebM)" : "fichier illisible",
      });
      continue;
    }
    if (kind === "video" && (info.duration ?? 0) > MAX_VIDEO_SECONDS + 0.5) {
      rejected.push({ name: file.name, reason: `vidéo de ${Math.round(info.duration!)} s (maximum ${MAX_VIDEO_SECONDS} s)` });
      continue;
    }
    if (kind === "video" && !info.width) {
      rejected.push({ name: file.name, reason: "aucune image vidéo lisible" });
      continue;
    }
    items.push({
      id: `m-${now}-${i}`,
      title: file.name.replace(/\.[^.]+$/, ""),
      kind,
      size: formatSize(file.size),
      addedAt: new Date(now + i).toISOString(),
      favorite: false,
      blob: file,
      ...info,
    });
  }
  return { items, rejected };
}

/** Élément enregistré → contenu affichable. */
export function storedToMedia(s: StoredMedia): MediaItem {
  return {
    id: s.id,
    title: s.title,
    kind: s.kind,
    size: s.size,
    addedAt: s.addedAt,
    favorite: s.favorite,
    url: URL.createObjectURL(s.blob),
    width: s.width,
    height: s.height,
    duration: s.duration,
  };
}
