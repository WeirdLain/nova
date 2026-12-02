// Historique des messages, gardé UNIQUEMENT sur cet ordinateur (IndexedDB de l'application).
// Le serveur ne fait que relayer : il efface chaque message dès que le destinataire l'a reçu.
// Plusieurs comptes peuvent utiliser le même PC : chaque message est rangé sous son compte.

export type ChatStatus = "sending" | "sent" | "delivered" | "failed" | "received";

export interface StoredMessage {
  id: string;
  /** Compte de cet ordinateur auquel appartient le message */
  owner: number;
  /** Conversation : « u:<id de l'ami> » ou « g:<id du groupe> » */
  conv: string;
  authorId: number;
  authorName: string;
  text: string;
  /** Millisecondes */
  sentAt: number;
  status: ChatStatus;
  error?: string;
  /** Chiffré de bout en bout (sinon : envoyé en clair, un destinataire n'avait pas de clé) */
  e2e?: boolean;
  /** Reçu chiffré mais illisible sur ce PC */
  unreadable?: boolean;
}

const DB_NAME = "messagerie";
const STORE = "messages";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, { keyPath: ["owner", "id"] });
      store.createIndex("owner", "owner");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = action(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req ? req.result : undefined);
    };
    tx.onerror = () => reject(tx.error);
  });
}

export const chatStore = {
  all: async (owner: number) =>
    (await run<StoredMessage[]>("readonly", (s) => s.index("owner").getAll(owner) as IDBRequest<StoredMessage[]>)) ?? [],
  putMany: (messages: StoredMessage[]) =>
    run("readwrite", (s) => {
      messages.forEach((m) => s.put(m));
    }),
  removeConversation: (owner: number, conv: string, ids: string[]) =>
    run("readwrite", (s) => {
      ids.forEach((id) => s.delete([owner, id]));
      void conv;
    }),
};

/** Identifiant de message : 12 octets aléatoires en hexadécimal (créé par l'expéditeur). */
export function newMessageId(): string {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Dernière lecture de chaque conversation (pour les messages non lus), par compte. */
const readKey = (owner: number) => `nova.lus.${owner}`;
export function loadReadMarks(owner: number): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(readKey(owner)) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}
export function saveReadMarks(owner: number, marks: Record<string, number>) {
  try {
    localStorage.setItem(readKey(owner), JSON.stringify(marks));
  } catch {
    /* ignoré */
  }
}
