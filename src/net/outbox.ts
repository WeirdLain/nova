// Suivi des envois récents : pour chaque destinataire, envoyé → reçu → affiché.
// Gardé sur cet ordinateur uniquement (30 derniers envois), mis à jour par les accusés
// que le serveur relaie en temps réel.
import { useSyncExternalStore } from "react";
import type { SendResult } from "./types";

export type DeliveryStatus = "sent" | "queued" | "offline" | "received" | "displayed" | "expired" | "failed" | "declined";

export interface OutboxRecipient {
  id: number;
  username: string;
  status: DeliveryStatus;
}

export interface OutboxEntry {
  sendId: string;
  at: number;
  title: string;
  recipients: OutboxRecipient[];
  queueNote?: string | null;
}

const KEY = "nova.envois";
const MAX = 30;

/** Ordre de progression : un état ne recule jamais (un accusé arrivé en retard est ignoré). */
const rank: Record<DeliveryStatus, number> = { offline: 0, declined: 0, sent: 1, queued: 1, failed: 1, expired: 1, received: 2, displayed: 3 };

function load(): OutboxEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as OutboxEntry[]) : [];
  } catch {
    return [];
  }
}

let entries: OutboxEntry[] = load();
const listeners = new Set<() => void>();

function commit(next: OutboxEntry[]) {
  entries = next.slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    /* stockage indisponible : le suivi reste en mémoire */
  }
  listeners.forEach((l) => l());
}

export const outbox = {
  add(result: SendResult, title: string) {
    commit([
      { sendId: result.sendId, at: Date.now(), title, recipients: result.recipients, queueNote: result.queueNote },
      ...entries.filter((e) => e.sendId !== result.sendId),
    ]);
  },

  /** Accusé relayé par le serveur pour un destinataire. */
  apply(sendId: string, userId: number, status: DeliveryStatus) {
    let changed = false;
    const next = entries.map((e) => {
      if (e.sendId !== sendId) return e;
      return {
        ...e,
        recipients: e.recipients.map((r) => {
          if (r.id !== userId) return r;
          // Expiré / perdu ne remplace jamais un « reçu » ; un accusé tardif remplace « perdu »
          const forward = rank[status] > rank[r.status] || (rank[status] === rank[r.status] && r.status !== status && rank[r.status] < 2);
          if (!forward) return r;
          changed = true;
          return { ...r, status };
        }),
      };
    });
    if (changed) commit(next);
  },

  clear() {
    commit([]);
  },
};

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useOutbox(): OutboxEntry[] {
  return useSyncExternalStore(subscribe, () => entries);
}

export const statusLabel: Record<DeliveryStatus, string> = {
  sent: "envoyé",
  queued: "en attente (hors ligne)",
  offline: "hors ligne, non conservé",
  declined: "n'accepte pas de contenus",
  received: "reçu",
  displayed: "affiché",
  expired: "expiré, jamais reçu",
  failed: "non confirmé",
};
