import { useRef } from "react";
import { useAppState } from "../../app/AppState";
import { useSendState } from "../../app/SendState";
import { PageHeader } from "../../components/layout/PageHeader";
import { MediaCard } from "../../components/media/MediaCard";
import { RecentSends } from "../../components/send/RecentSends";
import { RecipientPicker } from "../../components/send/RecipientPicker";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Icon, type IconName } from "../../components/ui/Icon";
import { useToast } from "../../components/ui/Toast";
import type { MediaKind } from "../../types";
import { importSummary } from "../../utils/format";
import { ACCEPTED_FILES } from "../../utils/importMedia";
import "./HomePage.css";

const quickActions: { kind: MediaKind; icon: IconName; label: string }[] = [
  { kind: "gif", icon: "gif", label: "Envoyer un GIF" },
  { kind: "image", icon: "image", label: "Envoyer une image" },
  { kind: "video", icon: "video", label: "Envoyer une vidéo" },
];

export function HomePage() {
  const notify = useToast();
  const { navigate } = useAppState();
  const { library, libraryLoaded, importFiles, openComposer, toggleFavorite } = useSendState();
  const importRef = useRef<HTMLInputElement>(null);

  const recent = library.filter((m) => m.kind !== "audio").sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite)).slice(0, 10);

  const onImport = async (files: FileList | null) => {
    const { added, rejected } = await importFiles(files);
    notify(importSummary(added.length, rejected), rejected.length ? (added.length ? "info" : "error") : "success");
  };

  return (
    <div className="page">
      <PageHeader title="Accueil" subtitle="Choisis tes amis, puis le contenu à leur envoyer." />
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

      <div className="page__body home">
        <section className="quick-send" aria-label="Envoi rapide">
          {quickActions.map((a) => (
            <button key={a.kind} type="button" className="quick-tile" onClick={() => openComposer({ kind: a.kind })}>
              <Icon name={a.icon} size={22} />
              <span>{a.label}</span>
            </button>
          ))}
        </section>

        <Card title="Destinataires">
          <RecipientPicker />
        </Card>

        <RecentSends />

        <Card
          title="Ma bibliothèque"
          action={
            library.length > 0 && (
              <div className="home-actions">
                <Button size="sm" icon="upload" onClick={() => importRef.current?.click()}>
                  Importer
                </Button>
                <Button size="sm" variant="ghost" onClick={() => navigate("library")}>
                  Tout voir
                </Button>
              </div>
            )
          }
        >
          {!libraryLoaded ? null : library.length === 0 ? (
            <div className="home-empty">
              <p className="muted">Ta bibliothèque est vide. Importe des GIF, images, vidéos ou sons MP3 depuis ton PC.</p>
              <Button variant="primary" icon="upload" onClick={() => importRef.current?.click()}>
                Importer des fichiers
              </Button>
            </div>
          ) : (
            <div className="media-grid home-media">
              {recent.map((m) => (
                <MediaCard key={m.id} item={m} onSelect={() => openComposer({ mediaId: m.id })} onToggleFavorite={() => toggleFavorite(m.id)} />
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
