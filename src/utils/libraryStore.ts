// Stockage local de la bibliothèque, directement dans l'application (IndexedDB de WebView2).
// Les fichiers importés restent enregistrés quand on ferme et rouvre l'application.
// La fenêtre principale ET les fenêtres flottantes lisent ce même stockage.
import type { MediaKind } from "../types";

export interface StoredMedia {
  id: string;
  title: string;
  kind: MediaKind;
  size: string;
  addedAt: string;
  favorite: boolean;
  blob: Blob;
  width?: number;
  height?: number;
  duration?: number;
  /** Contenu reçu d'un ami : gardé quelques secondes pour l'affichage, puis effacé */
  temporary?: boolean;
}

const DB_NAME = "bibliotheque";
const STORE = "contenus";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = action(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    tx.onerror = () => reject(tx.error);
  });
}

export const libraryStore = {
  getAll: () => run<StoredMedia[]>("readonly", (s) => s.getAll() as IDBRequest<StoredMedia[]>),
  get: (id: string) => run<StoredMedia | undefined>("readonly", (s) => s.get(id) as IDBRequest<StoredMedia | undefined>),
  put: (item: StoredMedia) => run("readwrite", (s) => s.put(item)),
  remove: (id: string) => run("readwrite", (s) => s.delete(id)),
};
