// Cœur de l'application : bibliothèque de contenus (enregistrée sur le PC), destinataires,
// panneau d'envoi. Les apparitions à l'écran sont de vraies fenêtres (voir native/popups.ts).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { MediaItem, MediaKind, Recipients } from "../types";
import { filesToStored, formatSize, storedToMedia, type Rejected } from "../utils/importMedia";
import { libraryStore, type StoredMedia } from "../utils/libraryStore";

interface ComposerOptions {
  mediaId?: string;
  kind?: MediaKind;
}

interface SendState {
  library: MediaItem[];
  libraryLoaded: boolean;
  /** Enregistre les fichiers choisis ; renvoie les contenus ajoutés et les fichiers refusés. */
  importFiles: (files: FileList | null) => Promise<{ added: MediaItem[]; rejected: Rejected[] }>;
  removeMedia: (id: string) => void;
  /** Copie un contenu reçu dans ma bibliothèque */
  addToLibrary: (blob: Blob, title: string, meta: { kind: MediaKind; width?: number; height?: number; duration?: number }) => Promise<void>;
  toggleFavorite: (id: string) => void;

  selection: Recipients;
  toggleFriend: (id: number) => void;
  toggleGroup: (id: number) => void;
  selectOnly: (selection: Partial<Recipients>) => void;
  clearSelection: () => void;

  composer: ComposerOptions | null;
  openComposer: (options?: ComposerOptions) => void;
  closeComposer: () => void;
}

const SendStateContext = createContext<SendState | null>(null);

const emptySelection: Recipients = { friendIds: [], groupIds: [] };

function toggle(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export function SendStateProvider({ children }: { children: ReactNode }) {
  const [library, setLibrary] = useState<MediaItem[]>([]);
  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const stored = useRef(new Map<string, StoredMedia>());
  const [selection, setSelection] = useState<Recipients>(emptySelection);
  const [composer, setComposer] = useState<ComposerOptions | null>(null);

  // Chargement de la bibliothèque enregistrée au démarrage
  useEffect(() => {
    let cancelled = false;
    libraryStore
      .getAll()
      .then((all) => {
        let items = all;
        if (cancelled) return;
        // Les contenus reçus restés en stockage (application fermée trop tôt) sont effacés
        items.filter((i) => i.temporary).forEach((i) => libraryStore.remove(i.id).catch(() => {}));
        items = items.filter((i) => !i.temporary);
        items.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
        items.forEach((i) => stored.current.set(i.id, i));
        setLibrary(items.map(storedToMedia));
      })
      .catch(() => {})
      .finally(() => !cancelled && setLibraryLoaded(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const importFiles = useCallback(async (files: FileList | null) => {
    const { items, rejected } = await filesToStored(files);
    await Promise.all(items.map((i) => libraryStore.put(i)));
    items.forEach((i) => stored.current.set(i.id, i));
    const added = items.map(storedToMedia);
    setLibrary((l) => [...added, ...l]);
    return { added, rejected };
  }, []);

  const addToLibrary = useCallback(
    async (blob: Blob, title: string, meta: { kind: MediaKind; width?: number; height?: number; duration?: number }) => {
      const item: StoredMedia = {
        id: `m-${Date.now()}-recu`,
        title,
        kind: meta.kind,
        size: formatSize(blob.size),
        addedAt: new Date().toISOString(),
        favorite: false,
        blob,
        width: meta.width,
        height: meta.height,
        duration: meta.duration,
      };
      await libraryStore.put(item);
      stored.current.set(item.id, item);
      setLibrary((l) => [storedToMedia(item), ...l]);
    },
    [],
  );

  const removeMedia = useCallback((id: string) => {
    libraryStore.remove(id).catch(() => {});
    stored.current.delete(id);
    setLibrary((l) => {
      const item = l.find((x) => x.id === id);
      if (item) URL.revokeObjectURL(item.url);
      return l.filter((x) => x.id !== id);
    });
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    const s = stored.current.get(id);
    if (s) {
      s.favorite = !s.favorite;
      libraryStore.put(s).catch(() => {});
    }
    setLibrary((l) => l.map((x) => (x.id === id ? { ...x, favorite: !x.favorite } : x)));
  }, []);

  const toggleFriend = useCallback((id: number) => setSelection((s) => ({ ...s, friendIds: toggle(s.friendIds, id) })), []);
  const toggleGroup = useCallback((id: number) => setSelection((s) => ({ ...s, groupIds: toggle(s.groupIds, id) })), []);
  const selectOnly = useCallback((s: Partial<Recipients>) => setSelection({ ...emptySelection, ...s }), []);
  const clearSelection = useCallback(() => setSelection(emptySelection), []);

  const openComposer = useCallback((options: ComposerOptions = {}) => setComposer(options), []);
  const closeComposer = useCallback(() => setComposer(null), []);

  const value = useMemo(
    () => ({
      library,
      libraryLoaded,
      importFiles,
      removeMedia,
      addToLibrary,
      toggleFavorite,
      selection,
      toggleFriend,
      toggleGroup,
      selectOnly,
      clearSelection,
      composer,
      openComposer,
      closeComposer,
    }),
    [library, libraryLoaded, importFiles, removeMedia, addToLibrary, toggleFavorite, selection, toggleFriend, toggleGroup, selectOnly, clearSelection, composer, openComposer, closeComposer],
  );

  return <SendStateContext.Provider value={value}>{children}</SendStateContext.Provider>;
}

export function useSendState(): SendState {
  const ctx = useContext(SendStateContext);
  if (!ctx) throw new Error("useSendState doit être utilisé dans <SendStateProvider>");
  return ctx;
}

export function selectionCount(s: Recipients): number {
  return s.friendIds.length + s.groupIds.length;
}
