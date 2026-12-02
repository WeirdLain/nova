import { useRef, useState } from "react";
import { selectionCount, useSendState } from "../../app/SendState";
import { errorMessage, useSession } from "../../app/SessionState";
import { api } from "../../net/api";
import { outbox } from "../../net/outbox";
import { prepareForSend, sealMedia } from "../../net/media";
import { showNativePopup } from "../../native/popups";
import type { CustomSpot, MediaKind, PopupContent, ScreenPosition, TextOverlay, VisualKind } from "../../types";
import { importSummary, kindLabelPlural, positionLabel } from "../../utils/format";
import { ACCEPTED_FILES, MAX_VIDEO_SECONDS } from "../../utils/importMedia";
import { MediaCard } from "../media/MediaCard";
import { MediaFrame } from "../media/MediaFrame";
import { TextOverlayView } from "../media/TextOverlayView";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { Tabs } from "../ui/Tabs";
import { useToast } from "../ui/Toast";
import { Toggle } from "../ui/Toggle";
import { loadSpot, PositionPicker } from "./PositionPicker";
import { RecipientPicker } from "./RecipientPicker";
import { TextEditor } from "./TextEditor";
import "./SendStudio.css";

type KindFilter = "all" | VisualKind;

/** Dernière position choisie (dont « Libre »), retenue d'un envoi à l'autre. */
const POSITION_KEY = "nova.position";
function readPosition(): ScreenPosition {
  try {
    return (localStorage.getItem(POSITION_KEY) as ScreenPosition | null) ?? "top-right";
  } catch {
    return "top-right";
  }
}

/** Préférence « garder pour les amis hors ligne », retenue d'un envoi à l'autre. */
const KEEP_KEY = "nova.garder-hors-ligne";
function readKeep(): boolean {
  try {
    return localStorage.getItem(KEEP_KEY) !== "0";
  } catch {
    return true;
  }
}

/** Panneau d'envoi : contenu, texte, destinataires, position, durée, son, aperçu, envoi. */
export function SendStudio() {
  const { composer } = useSendState();
  // La clé recrée le panneau (et remet ses réglages à zéro) à chaque ouverture
  return composer ? <StudioContent key={JSON.stringify(composer)} /> : null;
}

function StudioContent() {
  const notify = useToast();
  const { friends, groups, user } = useSession();
  const { composer, closeComposer, library, importFiles, selection, clearSelection } = useSendState();
  const importRef = useRef<HTMLInputElement>(null);

  const visuals = library.filter((m) => m.kind !== "audio");
  const sounds = library.filter((m) => m.kind === "audio");
  const initialKind = composer?.kind && composer.kind !== "audio" ? (composer.kind as VisualKind) : undefined;

  const [view, setView] = useState<"send" | "text">("send");
  const [kind, setKind] = useState<KindFilter>(initialKind ?? "all");
  const [mediaId, setMediaId] = useState<string | undefined>(
    composer?.mediaId ?? visuals.find((m) => !initialKind || m.kind === initialKind)?.id,
  );
  const [text, setText] = useState<TextOverlay | undefined>();
  const [position, setPosition] = useState<ScreenPosition>(readPosition);
  const [spot, setSpot] = useState<CustomSpot>(loadSpot);
  const choosePosition = (p: ScreenPosition) => {
    setPosition(p);
    try {
      localStorage.setItem(POSITION_KEY, p);
    } catch {
      /* ignoré */
    }
  };
  const [chosenDuration, setDuration] = useState(5);
  const [audioId, setAudioId] = useState<string>("");
  const [volume, setVolume] = useState(70);
  const [muted, setMuted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [keepOffline, setKeepOffline] = useState(readKeep);

  const media = visuals.find((m) => m.id === mediaId);
  // Une vidéo s'affiche le temps de sa lecture (15 s maximum) ; le reste, la durée choisie
  const videoDuration = media?.kind === "video" ? Math.min(MAX_VIDEO_SECONDS, Math.max(1, Math.ceil((media.duration ?? MAX_VIDEO_SECONDS) - 0.05))) : null;
  const duration = videoDuration ?? chosenDuration;
  const choices = visuals.filter((m) => kind === "all" || m.kind === kind);
  const count = selectionCount(selection);
  const hasSound = media?.kind === "video" || !!audioId;

  const names = [
    ...selection.friendIds.map((id) => friends.find((f) => f.id === id)?.username),
    ...selection.groupIds.map((id) => groups.find((g) => g.id === id)?.name),
  ].filter(Boolean) as string[];
  const who = names.length <= 2 ? names.join(" et ") : `${names.slice(0, 2).join(", ")} +${names.length - 2}`;

  const content = (): PopupContent | undefined =>
    media && {
      mediaId: media.id,
      audioId: media.kind !== "video" && audioId ? audioId : undefined,
      text,
      volume,
      muted,
    };

  /** Ouvre une vraie fenêtre flottante sur ce PC. */
  const display = async () => {
    const c = content();
    if (!c || !media) return false;
    setBusy(true);
    try {
      await showNativePopup({ media, content: c, position, spot, durationSec: duration });
      return true;
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Envoi réel : le fichier part au serveur, qui vérifie les destinataires et le relaie
  // à ceux qui sont connectés ; il apparaît alors dans une fenêtre flottante sur leur écran.
  const send = async () => {
    const c = content();
    if (!c || !media || count === 0) return;
    setBusy(true);
    try {
      const file = await prepareForSend(media.id);
      const sound = c.audioId ? await prepareForSend(c.audioId) : undefined;
      const settings = {
        text: c.text ?? null,
        position,
        spot: position === "custom" ? spot : null,
        durationMs: duration * 1000,
        volume,
        muted,
      };
      // Tous les destinataires : amis choisis + membres des groupes choisis
      const recipients = [
        ...new Set([
          ...selection.friendIds,
          ...groups.filter((g) => selection.groupIds.includes(g.id)).flatMap((g) => g.members.map((m) => m.id)),
        ]),
      ].filter((id) => id !== user?.id);
      // Chiffré de bout en bout si chacun a une clé ; sinon en clair (ancienne version de Nova)
      let sealed: Awaited<ReturnType<typeof sealMedia>> = null;
      try {
        sealed = user ? await sealMedia(user.id, recipients, { ...settings, media: file.info, audio: sound?.info }, file.blob, sound?.blob) : null;
      } catch (e) {
        console.error("Chiffrement impossible", e);
      }
      const base = { friendIds: selection.friendIds, groupIds: selection.groupIds, keepOffline };
      const result = sealed
        ? await api.send(
            { ...base, encrypted: sealed.envelope, media: { mime: "application/octet-stream" }, position: "center", durationMs: 5000, volume: 0, muted: true },
            sealed.blob,
          )
        : await api.send(
            { ...base, ...settings, text: c.text, spot: settings.spot ?? undefined, media: file.info, audio: sound?.info },
            file.blob,
            sound?.blob,
          );
      outbox.add(result, media.title);
      if (!sealed) notify("Envoyé sans chiffrement de bout en bout : un destinataire n'a pas encore la dernière version de Nova.", "info");
      // L'état « reçu » puis « affiché » arrive ensuite, destinataire par destinataire
      const by = (st: string) => result.recipients.filter((r) => r.status === st).map((r) => r.username);
      const [sent, queued, offline, declined] = [by("sent"), by("queued"), by("offline"), by("declined")];
      const parts = [
        sent.length && `transmis à ${sent.join(", ")}`,
        queued.length && `gardé pour ${queued.join(", ")} (hors ligne)`,
        offline.length && `non reçu par ${offline.join(", ")} (hors ligne)`,
        declined.length && `${declined.join(", ")} n'accepte pas de contenus pour le moment`,
      ].filter(Boolean);
      notify(`Envoi : ${parts.join(" · ")}`, sent.length || queued.length ? "success" : "info");
      if (result.queueNote) notify(result.queueNote, "info");
      if (sent.length || queued.length) {
        clearSelection();
        closeComposer();
      }
    } catch (e) {
      notify(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const onImport = async (files: FileList | null) => {
    const { added, rejected } = await importFiles(files);
    notify(importSummary(added.length, rejected), rejected.length ? (added.length ? "info" : "error") : "success");
    const firstVisual = added.find((m) => m.kind !== "audio");
    const firstSound = added.find((m) => m.kind === "audio");
    if (firstVisual) {
      setKind("all");
      setMediaId(firstVisual.id);
      setText(undefined);
    }
    if (firstSound) setAudioId(firstSound.id);
  };

  const pickMedia = (id: string) => {
    if (id !== mediaId) setText(undefined);
    setMediaId(id);
  };

  return (
    <Modal
      open
      size="lg"
      onClose={closeComposer}
      title={view === "text" ? "Texte sur le contenu" : "Nouvel envoi"}
      footer={
        view === "send" ? (
          <div className="studio-footer">
            <p className="studio-footer__summary">
              {count === 0 ? "Aucun destinataire" : `Pour ${who} · ${duration} s · ${positionLabel[position]}`}
            </p>
            <Button variant="ghost" onClick={closeComposer}>
              Annuler
            </Button>
            <Button variant="primary" icon="send" disabled={!media || count === 0 || busy} onClick={send}>
              Envoyer
            </Button>
          </div>
        ) : undefined
      }
    >
      <input
        ref={importRef}
        type="file"
        hidden
        multiple
        accept={ACCEPTED_FILES}
        onChange={(e) => {
          onImport(e.target.files);
          e.target.value = "";
        }}
      />

      {view === "text" && media ? (
        <div className="studio studio--text">
          <TextEditor
            media={media}
            initial={text}
            onCancel={() => setView("send")}
            onSave={(t) => {
              setText(t);
              setView("send");
            }}
          />
        </div>
      ) : (
        <div className="studio">
          <div className="studio__left">
            <div className="studio__stage frame-box">
              {media ? (
                <MediaFrame key={media.id} item={media}>
                  {text && <TextOverlayView overlay={text} />}
                </MediaFrame>
              ) : (
                <div className="studio__placeholder">Aucun contenu sélectionné</div>
              )}
            </div>
            <div className="studio__stage-actions">
              <Button size="sm" icon="type" disabled={!media} onClick={() => setView("text")}>
                {text ? "Modifier le texte" : "Ajouter un texte"}
              </Button>
              {text && (
                <Button size="sm" variant="ghost" onClick={() => setText(undefined)}>
                  Retirer le texte
                </Button>
              )}
            </div>

            <div className="studio__picker">
              <div className="studio__picker-bar">
                <Tabs<KindFilter>
                  value={kind}
                  onChange={setKind}
                  options={[
                    { value: "all", label: "Tout" },
                    { value: "gif", label: kindLabelPlural.gif },
                    { value: "image", label: kindLabelPlural.image },
                    { value: "video", label: kindLabelPlural.video },
                  ]}
                />
                <Button size="sm" icon="upload" onClick={() => importRef.current?.click()}>
                  Importer
                </Button>
              </div>
              {choices.length === 0 ? (
                <div className="studio__empty">
                  <p>Aucun contenu{kind !== "all" ? ` de type ${kindLabelPlural[kind as MediaKind]}` : ""} dans ta bibliothèque.</p>
                  <Button variant="primary" icon="upload" onClick={() => importRef.current?.click()}>
                    Choisir un fichier sur le PC
                  </Button>
                </div>
              ) : (
                <div className="studio__choices">
                  {choices.map((m) => (
                    <MediaCard key={m.id} item={m} compact selected={m.id === mediaId} onSelect={() => pickMedia(m.id)} />
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="studio__right">
            <section className="studio-step">
              <h3 className="studio-step__title">Destinataires {count > 0 && <span className="faint">({count})</span>}</h3>
              <RecipientPicker size="sm" />
            </section>

            <section className="studio-step">
              <h3 className="studio-step__title">Position et durée</h3>
              <div className="studio-appear">
                <PositionPicker value={position} onChange={choosePosition} spot={spot} onSpotChange={setSpot} />
                {videoDuration !== null ? (
                  <div className="studio-duration">
                    <span className="studio-duration__value">{duration} {duration > 1 ? "secondes" : "seconde"}</span>
                    <span className="studio-duration__scale">
                      <span>Durée de la vidéo ({MAX_VIDEO_SECONDS} s maximum)</span>
                    </span>
                  </div>
                ) : (
                <div className="studio-duration">
                  <span className="studio-duration__value">{duration} {duration > 1 ? "secondes" : "seconde"}</span>
                  <input
                    className="range"
                    type="range"
                    min={1}
                    max={10}
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    aria-label="Durée d'affichage en secondes"
                  />
                  <span className="studio-duration__scale">
                    <span>1 s</span>
                    <span>10 s</span>
                  </span>
                </div>
                )}
              </div>
            </section>

            <section className="studio-step">
              <h3 className="studio-step__title">Son</h3>
              {media?.kind === "video" ? (
                <p className="studio-sound__note">Le son de la vidéo sera joué.</p>
              ) : (
                <div className="studio-sound__pick">
                  <select className="select" value={audioId} onChange={(e) => setAudioId(e.target.value)} aria-label="Son MP3 associé">
                    <option value="">Aucun son</option>
                    {sounds.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                  <Button size="sm" icon="music" onClick={() => importRef.current?.click()}>
                    Importer un MP3
                  </Button>
                </div>
              )}
              {hasSound && (
                <div className="studio-sound">
                  <Toggle checked={!muted} onChange={(on) => setMuted(!on)} label="Activer le son" />
                  <span className="studio-sound__label">{muted ? "Muet" : `Volume ${volume} %`}</span>
                  <input
                    className="range"
                    type="range"
                    min={0}
                    max={100}
                    value={volume}
                    disabled={muted}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Volume"
                  />
                </div>
              )}
            </section>

            <section className="studio-step">
              <h3 className="studio-step__title">Amis hors ligne</h3>
              <div className="studio-sound">
                <Toggle
                  checked={keepOffline}
                  onChange={(on) => {
                    setKeepOffline(on);
                    try {
                      localStorage.setItem(KEEP_KEY, on ? "1" : "0");
                    } catch {
                      /* ignoré */
                    }
                  }}
                  label="Garder pour les amis hors ligne"
                />
                <span className="studio-sound__label">Garder pour les amis hors ligne</span>
              </div>
              <p className="studio-sound__note">
                {keepOffline
                  ? "Le contenu est gardé au plus 24 h, puis effacé. Il est supprimé dès qu'il est reçu."
                  : "Les amis hors ligne ne recevront pas ce contenu."}
              </p>
            </section>

            <Button icon="monitor" disabled={!media || busy} onClick={display}>
              Aperçu sur mon écran
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
