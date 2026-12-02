import { useEffect, useRef, useState } from "react";
import { useSendState } from "../../app/SendState";
import { PageHeader } from "../../components/layout/PageHeader";
import { MediaCard } from "../../components/media/MediaCard";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { Tabs } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/Toast";
import type { MediaItem } from "../../types";
import { importSummary, kindLabelPlural } from "../../utils/format";
import { ACCEPTED_FILES } from "../../utils/importMedia";
import "./LibraryPage.css";

type Filter = "all" | "gif" | "image" | "video" | "audio" | "favorite";

const filterTest: Record<Filter, (m: MediaItem) => boolean> = {
  all: () => true,
  gif: (m) => m.kind === "gif",
  image: (m) => m.kind === "image",
  video: (m) => m.kind === "video",
  audio: (m) => m.kind === "audio",
  favorite: (m) => !!m.favorite,
};

const filterLabel: Record<Filter, string> = {
  all: "Tout",
  gif: kindLabelPlural.gif,
  image: kindLabelPlural.image,
  video: kindLabelPlural.video,
  audio: "Sons",
  favorite: "Favoris",
};

export function LibraryPage() {
  const notify = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const { library, libraryLoaded, importFiles, removeMedia, toggleFavorite, openComposer } = useSendState();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [listening, setListening] = useState<string | null>(null);
  const previewAudio = useRef<HTMLAudioElement | null>(null);

  // Arrête l'écoute en quittant la page
  useEffect(() => () => previewAudio.current?.pause(), []);

  /** Écouter / arrêter un son MP3 */
  const toggleListen = (m: MediaItem) => {
    previewAudio.current?.pause();
    if (listening === m.id) return setListening(null);
    const a = new Audio(m.url);
    a.onended = () => setListening(null);
    a.play().catch(() => notify("Lecture impossible", "error"));
    previewAudio.current = a;
    setListening(m.id);
  };

  const q = query.trim().toLowerCase();
  const visible = library.filter((m) => filterTest[filter](m) && m.title.toLowerCase().includes(q));

  const onFiles = async (files: FileList | null) => {
    const { added, rejected } = await importFiles(files);
    if (added.length) setFilter("all");
    notify(importSummary(added.length, rejected), rejected.length ? (added.length ? "info" : "error") : "success");
  };

  const remove = (m: MediaItem) => {
    if (listening === m.id) previewAudio.current?.pause();
    removeMedia(m.id);
    notify(`« ${m.title} » retiré de la bibliothèque`, "info");
  };

  const importButton = (
    <Button variant="primary" icon="upload" onClick={() => inputRef.current?.click()}>
      Importer depuis le PC
    </Button>
  );

  return (
    <div className="page">
      <PageHeader
        title="Bibliothèque"
        subtitle={`${library.length} fichier${library.length > 1 ? "s" : ""} enregistré${library.length > 1 ? "s" : ""}`}
        actions={importButton}
      />
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        accept={ACCEPTED_FILES}
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <div className="page__body library">
        {libraryLoaded && library.length === 0 ? (
          <EmptyState
            icon="library"
            title="Bibliothèque vide"
            text="Importe des GIF, images, vidéos (15 s maximum) ou sons MP3 depuis ton PC. Ils restent enregistrés ici."
            action={importButton}
          />
        ) : (
          <>
            <div className="library-toolbar">
              <Tabs<Filter>
                value={filter}
                onChange={setFilter}
                options={(Object.keys(filterLabel) as Filter[]).map((f) => ({
                  value: f,
                  label: filterLabel[f],
                  count: library.filter(filterTest[f]).length,
                }))}
              />
              <Input className="library-search" icon="search" placeholder="Rechercher…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>

            {visible.length === 0 ? (
              <p className="library-none">Aucun contenu ne correspond.</p>
            ) : (
              <div className="media-grid library-grid">
                {visible.map((m) => (
                  <MediaCard
                    key={m.id}
                    item={m}
                    onSelect={() => (m.kind === "audio" ? toggleListen(m) : openComposer({ mediaId: m.id }))}
                    hoverLabel={m.kind === "audio" ? (listening === m.id ? "Arrêter" : "Écouter") : "Envoyer"}
                    playing={listening === m.id}
                    onToggleFavorite={() => toggleFavorite(m.id)}
                    onDelete={() => remove(m)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
