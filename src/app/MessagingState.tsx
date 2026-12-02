// Messagerie : conversations privées (amis) et de groupe.
// L'historique est gardé sur cet ordinateur uniquement ; le serveur relaie et oublie.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useToast } from "../components/ui/Toast";
import { notifyWindows, novaInBackground } from "../native/notify";
import { getPrefs } from "./prefs";
import { chatStore, loadReadMarks, newMessageId, saveReadMarks, type StoredMessage } from "../net/chatStore";
import { b64, decryptFrom, encryptFor, publishMyKey } from "../net/e2e";
import type { ChatEvent } from "../net/types";
import { useAppState } from "./AppState";
import { useSession } from "./SessionState";

export const MAX_MESSAGE_CHARS = 2000;

/** Clé de conversation : « u:12 » (ami) ou « g:3 » (groupe) */
export const convOfFriend = (id: number) => `u:${id}`;
export const convOfGroup = (id: number) => `g:${id}`;

function convTarget(conv: string): { userId: number } | { groupId: number } {
  const id = Number(conv.slice(2));
  return conv.startsWith("g:") ? { groupId: id } : { userId: id };
}

interface Messaging {
  /** Messages de toutes les conversations, du plus ancien au plus récent */
  messages: StoredMessage[];
  byConversation: (conv: string) => StoredMessage[];
  unread: (conv: string) => number;
  totalUnread: number;
  send: (conv: string, text: string) => void;
  retry: (id: string) => void;
  markRead: (conv: string) => void;
  clearConversation: (conv: string) => Promise<void>;
}

const MessagingContext = createContext<Messaging | null>(null);

export function MessagingProvider({ children }: { children: ReactNode }) {
  const { user, realtime, friends, groups, status } = useSession();
  const { page, activeConversation } = useAppState();
  const notify = useToast();
  const owner = user?.id ?? 0;
  const [messages, setMessages] = useState<StoredMessage[]>([]);
  const [readMarks, setReadMarks] = useState<Record<string, number>>({});
  const messagesRef = useRef<StoredMessage[]>([]);
  messagesRef.current = messages;

  // Pour savoir, à l'arrivée d'un message, s'il faut prévenir l'utilisateur
  const viewRef = useRef({ page, activeConversation, friends, groups, status });
  viewRef.current = { page, activeConversation, friends, groups, status };

  /** Ajoute ou met à jour des messages (mémoire + stockage local). */
  const upsert = useCallback((list: StoredMessage[]) => {
    if (list.length === 0) return;
    chatStore.putMany(list).catch((e) => console.error("Stockage des messages impossible", e));
    setMessages((current) => {
      const map = new Map(current.map((m) => [m.id, m]));
      list.forEach((m) => map.set(m.id, { ...map.get(m.id), ...m }));
      return [...map.values()].sort((a, b) => a.sentAt - b.sentAt);
    });
  }, []);

  const patch = useCallback(
    (id: string, change: Partial<StoredMessage>) => {
      const m = messagesRef.current.find((x) => x.id === id);
      if (m) upsert([{ ...m, ...change }]);
    },
    [upsert],
  );

  /** Destinataires d'une conversation (pour chiffrer pour chacun de leurs appareils). */
  const recipientsOf = useCallback(
    (conv: string): number[] => {
      const id = Number(conv.slice(2));
      if (conv.startsWith("u:")) return [id];
      return (viewRef.current.groups.find((g) => g.id === id)?.members ?? []).map((m) => m.id).filter((m) => m !== owner);
    },
    [owner],
  );

  /** Envoie un message : chiffré de bout en bout si tous les destinataires ont une clé. */
  const transmit = useCallback(
    async (m: StoredMessage) => {
      let sealed: Awaited<ReturnType<typeof encryptFor>> = null;
      try {
        sealed = await encryptFor(owner, recipientsOf(m.conv), m.id, new TextEncoder().encode(JSON.stringify({ text: m.text })));
      } catch (e) {
        console.error("Chiffrement impossible", e);
      }
      if (sealed) {
        const enc = { ...sealed.envelope, ct: b64.from(sealed.ciphertext) };
        if (m.e2e !== true) patch(m.id, { e2e: true });
        return realtime.send({ type: "chat", id: m.id, to: convTarget(m.conv), enc });
      }
      if (m.e2e !== false) patch(m.id, { e2e: false });
      return realtime.send({ type: "chat", id: m.id, to: convTarget(m.conv), text: m.text });
    },
    [owner, realtime, recipientsOf, patch],
  );

  // Chargement de l'historique de ce compte
  useEffect(() => {
    if (!owner) return;
    setReadMarks(loadReadMarks(owner));
    chatStore
      .all(owner)
      .then((list) => setMessages(list.sort((a, b) => a.sentAt - b.sentAt)))
      .catch((e) => console.error("Lecture des messages impossible", e));
  }, [owner]);

  // Événements temps réel
  useEffect(() => {
    if (!owner) return;
    return realtime.subscribe((event) => {
      switch (event.type) {
        case "ready":
          // Clé publique de cet appareil (pour que les amis puissent chiffrer pour lui)
          publishMyKey(owner).catch((e) => console.error("Publication de la clé impossible", e));
          // Messages écrits pendant une coupure : envoyés maintenant (même identifiant,
          // le serveur ne les duplique pas)
          messagesRef.current.filter((m) => m.status === "sending").forEach((m) => void transmit(m));
          break;
        case "chat":
          receive(event).catch((e) => console.error("Message illisible", e));
          break;
        case "chat-ack":
          if (messagesRef.current.find((m) => m.id === event.id)?.status === "sending") {
            patch(event.id, { status: "sent", sentAt: event.sentAt * 1000 });
          }
          break;
        case "chat-delivered":
          patch(event.id, { status: "delivered" });
          break;
        case "chat-error":
          patch(event.id, { status: "failed", error: event.error });
          break;
      }
    });

    async function receive(e: ChatEvent) {
      const conv = e.mine
        ? e.to?.groupId != null
          ? convOfGroup(e.to.groupId)
          : convOfFriend(e.to?.userId ?? 0)
        : e.groupId != null
          ? convOfGroup(e.groupId)
          : convOfFriend(e.from.id);
      const known = messagesRef.current.find((m) => m.id === e.id);
      // Mon propre message, déjà connu ici : seul l'état change
      if (e.mine && known) {
        if (known.status === "sending") patch(e.id, { status: "sent" });
        return;
      }
      let text = e.text ?? "";
      let unreadable = false;
      if (e.enc) {
        try {
          const plain = await decryptFrom(owner, e.from.id, e.id, e.enc, b64.to(e.enc.ct ?? ""));
          text = String((JSON.parse(new TextDecoder().decode(plain)) as { text?: unknown }).text ?? "");
        } catch (err) {
          console.error("Déchiffrement impossible", err);
          text = "Message chiffré illisible sur ce PC (il a été envoyé avant que ce PC ait sa clé, ou il a été modifié).";
          unreadable = true;
        }
      }
      const message: StoredMessage = {
        id: e.id,
        owner,
        conv,
        authorId: e.from.id,
        authorName: e.from.username,
        text,
        sentAt: e.sentAt * 1000,
        status: e.mine ? "sent" : "received",
        e2e: !!e.enc,
        unreadable,
      };
      upsert([message]);
      if (e.mine) return;
      // Bien enregistré ici : le serveur peut l'effacer
      realtime.send({ type: "chat-received", ids: [e.id] });
      if (known) return;
      const v = viewRef.current;
      const short = text.length > 80 ? `${text.slice(0, 80)}…` : text;
      const where = e.groupId != null ? ` (${v.groups.find((g) => g.id === e.groupId)?.name ?? "groupe"})` : "";
      // Nova caché près de l'horloge ou derrière une autre fenêtre : notification Windows
      // (jamais en « ne pas déranger »)
      if (novaInBackground()) {
        if (v.status !== "dnd" && getPrefs().notifyMessages) notifyWindows(`${e.from.username}${where}`, short);
        return;
      }
      if (v.page === "messages" && v.activeConversation === conv) return;
      notify(`${e.from.username}${where} : ${short}`, "info");
    }
  }, [owner, realtime, upsert, patch, transmit, notify]);

  const send = useCallback(
    (conv: string, raw: string) => {
      const text = raw.trim();
      if (!text || !user) return;
      const m: StoredMessage = {
        id: newMessageId(),
        owner: user.id,
        conv,
        authorId: user.id,
        authorName: user.username,
        text: text.slice(0, MAX_MESSAGE_CHARS),
        sentAt: Date.now(),
        status: "sending",
      };
      upsert([m]);
      // Hors connexion : il reste « en cours d'envoi » et part à la reconnexion
      void transmit(m);
    },
    [user, upsert, transmit],
  );

  const retry = useCallback(
    (id: string) => {
      const m = messagesRef.current.find((x) => x.id === id);
      if (!m) return;
      const again = { ...m, status: "sending" as const, error: undefined };
      upsert([again]);
      void transmit(again);
    },
    [upsert, transmit],
  );

  const markRead = useCallback(
    (conv: string) => {
      setReadMarks((marks) => {
        const next = { ...marks, [conv]: Date.now() };
        saveReadMarks(owner, next);
        return next;
      });
    },
    [owner],
  );

  const clearConversation = useCallback(
    async (conv: string) => {
      const ids = messagesRef.current.filter((m) => m.conv === conv).map((m) => m.id);
      await chatStore.removeConversation(owner, conv, ids);
      setMessages((list) => list.filter((m) => m.conv !== conv));
    },
    [owner],
  );

  const value = useMemo<Messaging>(() => {
    const byConversation = (conv: string) => messages.filter((m) => m.conv === conv);
    const unread = (conv: string) => {
      const mark = readMarks[conv] ?? 0;
      return messages.filter((m) => m.conv === conv && m.authorId !== owner && m.sentAt > mark).length;
    };
    const convs = new Set(messages.map((m) => m.conv));
    const totalUnread = [...convs].reduce((sum, c) => sum + unread(c), 0);
    return { messages, byConversation, unread, totalUnread, send, retry, markRead, clearConversation };
  }, [messages, readMarks, owner, send, retry, markRead, clearConversation]);

  return <MessagingContext.Provider value={value}>{children}</MessagingContext.Provider>;
}

export function useMessaging(): Messaging {
  const ctx = useContext(MessagingContext);
  if (!ctx) throw new Error("useMessaging doit être utilisé dans <MessagingProvider>");
  return ctx;
}
