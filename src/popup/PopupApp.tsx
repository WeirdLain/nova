// Contenu d'une fenêtre flottante (une fenêtre Windows native créée par Rust).
// Elle lit sa demande auprès de Rust, charge le fichier depuis la bibliothèque locale,
// l'affiche avec son texte et son son, puis demande à Rust de la fermer.
import { invoke } from "@tauri-apps/api/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { MediaFrame } from "../components/media/MediaFrame";
import { TextOverlayView } from "../components/media/TextOverlayView";
import type { MediaItem, PopupContent } from "../types";
import { storedToMedia } from "../utils/importMedia";
import { libraryStore } from "../utils/libraryStore";
import "./PopupApp.css";

interface Payload {
  content: PopupContent;
  durationMs: number;
}

/** Petit son d'arrivée, synthétisé (aucun fichier). */
function playArrivalSound(sinkId?: string) {
  try {
    const ctx = new AudioContext();
    const withSink = ctx as AudioContext & { setSinkId?: (id: string) => Promise<void> };
    if (sinkId && withSink.setSinkId) withSink.setSinkId(sinkId).catch(() => {});
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
    osc.onended = () => ctx.close();
  } catch {
    /* son indisponible : sans importance */
  }
}

/** Envoie le son d'un lecteur vers la sortie choisie (si elle existe encore). */
function routeAudio(el: HTMLMediaElement | null | undefined, sinkId?: string) {
  const media = el as (HTMLMediaElement & { setSinkId?: (id: string) => Promise<void> }) | null | undefined;
  if (media && sinkId && media.setSinkId) media.setSinkId(sinkId).catch(() => {});
}

/** Durée de l'animation de disparition (ms). */
const FADE_OUT_MS = 250;

const log = (message: string) => {
  if (import.meta.env.DEV) invoke("popup_log", { message }).catch(() => {});
};

async function loadMedia(id: string): Promise<MediaItem | undefined> {
  const stored = await libraryStore.get(id);
  return stored ? storedToMedia(stored) : undefined;
}

export function PopupApp() {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [media, setMedia] = useState<MediaItem | null>(null);
  const [audio, setAudio] = useState<MediaItem | null>(null);
  const [phase, setPhase] = useState<"loading" | "visible" | "leaving">("loading");
  const audioRef = useRef<HTMLAudioElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const shownAt = useRef(0);

  const close = useCallback(() => {
    if (shownAt.current) log(`fermeture après ${Math.round(performance.now() - shownAt.current)} ms`);
    invoke("close_popup").catch(() => {});
  }, []);

  // 1. Récupérer la demande et charger les fichiers
  useEffect(() => {
    (async () => {
      try {
        const p = await invoke<Payload>("get_popup_payload");
        const m = await loadMedia(p.content.mediaId);
        if (!m) throw new Error("contenu absent de la bibliothèque");
        const a = p.content.audioId ? await loadMedia(p.content.audioId) : undefined;
        setPayload(p);
        setMedia(m);
        setAudio(a ?? null);
      } catch (e) {
        log(`erreur : ${e instanceof Error ? e.message : String(e)}`);
        close();
      }
    })();
  }, [close]);

  // 2. Le média est prêt : on l'affiche et on lance le compte à rebours
  const onReady = useCallback(() => {
    if (started.current || !payload) return;
    started.current = true;
    shownAt.current = performance.now();
    setPhase("visible");
    const { content, durationMs } = payload;
    log(`affiché (${media?.kind}, texte : ${content.text?.text ? `« ${content.text.text} »` : "aucun"})`);

    const volume = Math.min(1, Math.max(0, content.volume / 100));
    if (content.arrivalSound) playArrivalSound(content.sinkId);
    routeAudio(audioRef.current, content.sinkId);
    routeAudio(frameRef.current?.querySelector("video"), content.sinkId);
    const a = audioRef.current;
    if (a && !content.muted) {
      a.volume = volume;
      a.play()
        .then(() => log(`son MP3 en lecture (volume ${content.volume} %)`))
        .catch((err) => log(`son MP3 bloqué : ${err}`));
    }
    const v = frameRef.current?.querySelector("video");
    if (v) {
      setTimeout(() => log(`vidéo : lecture ${!v.paused ? "oui" : "non"}, son ${v.muted ? "coupé" : `actif (volume ${Math.round(v.volume * 100)} %)`}`), 300);
    }

    setTimeout(() => setPhase("leaving"), Math.max(0, durationMs - FADE_OUT_MS));
    setTimeout(close, durationMs);
  }, [payload, media, close]);

  if (!payload || !media) return null;
  const { content } = payload;

  return (
    <div className={`popup-root popup-root--${phase}`} onClick={close} title="Cliquer pour fermer">
      <MediaFrame
        ref={frameRef}
        item={media}
        fill
        sound={!content.muted}
        volume={content.volume}
        onReady={onReady}
        onError={() => {
          log("erreur : fichier illisible");
          close();
        }}
      >
        {content.text && <TextOverlayView overlay={content.text} />}
      </MediaFrame>
      {content.sender && <span className="popup-root__sender">{content.sender}</span>}
      {audio && <audio ref={audioRef} src={audio.url} preload="auto" />}
      <span className="popup-root__progress" style={{ animationDuration: `${payload.durationMs}ms` }} />
    </div>
  );
}
