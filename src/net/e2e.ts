// Chiffrement de bout en bout (WebCrypto, intégré à WebView2 : aucune bibliothèque maison).
//
// - Chaque ordinateur a sa paire de clés ECDH P-256. La clé PRIVÉE est créée « non
//   exportable » et rangée dans le stockage local : elle ne quitte jamais ce PC. Seule la
//   clé PUBLIQUE est publiée sur le serveur.
// - Pour chaque message ou média : une clé aléatoire AES-256-GCM chiffre le contenu une
//   seule fois ; cette clé est ensuite chiffrée pour chaque appareil destinataire
//   (échange ECDH entre mon appareil et le sien, puis HKDF-SHA-256).
// - Le serveur et les intermédiaires réseau ne voient que des données illisibles. Ils voient encore QUI
//   écrit à QUI, QUAND, et la TAILLE (métadonnées).
import { api } from "./api";
import type { Envelope } from "./types";

const enc = new TextEncoder();

export const b64 = {
  from(bytes: ArrayBuffer | Uint8Array): string {
    const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let s = "";
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return btoa(s);
  },
  to(s: string): Uint8Array {
    return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  },
};

/* ---------- Clé de cet appareil ---------- */

interface DeviceKey {
  owner: number;
  deviceId: string;
  privateKey: CryptoKey;
  publicKey: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("cles", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("appareil", { keyPath: "owner" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("appareil", mode);
    const req = fn(tx.objectStore("appareil"));
    tx.oncomplete = () => {
      db.close();
      resolve(req.result as T);
    };
    tx.onerror = () => reject(tx.error);
  });
}

const devices = new Map<number, Promise<DeviceKey>>();

/** Clé de cet appareil pour ce compte (créée au premier usage). */
export function myDevice(owner: number): Promise<DeviceKey> {
  let p = devices.get(owner);
  if (!p) {
    p = (async () => {
      const existing = await idb<DeviceKey | undefined>("readonly", (s) => s.get(owner));
      if (existing) return existing;
      const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
      const device: DeviceKey = {
        owner,
        deviceId: [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join(""),
        privateKey: pair.privateKey,
        publicKey: b64.from(await crypto.subtle.exportKey("raw", pair.publicKey)),
      };
      await idb("readwrite", (s) => s.put(device));
      return device;
    })();
    devices.set(owner, p);
    p.catch(() => devices.delete(owner));
  }
  return p;
}

/** Publie la clé publique de cet appareil (à chaque connexion : sans effet si déjà connue). */
export async function publishMyKey(owner: number): Promise<void> {
  const d = await myDevice(owner);
  await api.putKey(d.deviceId, d.publicKey);
}

/* ---------- Clés publiques des autres ---------- */

type PublicDevice = { deviceId: string; publicKey: string };
const cache = new Map<number, { at: number; devices: PublicDevice[] }>();
const CACHE_MS = 2 * 60_000;

async function devicesOf(userIds: number[], fresh = false): Promise<Map<number, PublicDevice[]>> {
  const now = Date.now();
  const missing = userIds.filter((id) => fresh || !cache.has(id) || now - cache.get(id)!.at > CACHE_MS);
  if (missing.length) {
    const res = await api.keys([...new Set(missing)]);
    missing.forEach((id) => cache.set(id, { at: now, devices: res[String(id)] ?? [] }));
  }
  return new Map(userIds.map((id) => [id, cache.get(id)?.devices ?? []]));
}

const importPublic = (raw: string) =>
  crypto.subtle.importKey("raw", b64.to(raw) as BufferSource, { name: "ECDH", namedCurve: "P-256" }, false, []);

/** Clé qui protège la clé du contenu entre deux appareils précis, pour un envoi précis. */
async function wrapKey(myPrivate: CryptoKey, theirPublic: string, id: string, fromDev: string, toDev: string): Promise<CryptoKey> {
  const bits = await crypto.subtle.deriveBits({ name: "ECDH", public: await importPublic(theirPublic) }, myPrivate, 256);
  const hkdf = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: enc.encode(id), info: enc.encode(`nova-e2e-v1|${fromDev}|${toDev}`) },
    hkdf,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/* ---------- Chiffrer / déchiffrer ---------- */

/**
 * Chiffre un contenu pour tous les appareils des destinataires (et mes autres appareils).
 * Renvoie null si un destinataire n'a encore aucune clé (ancienne version de Nova) :
 * l'envoi se fait alors en clair, et l'interface l'indique.
 */
export async function encryptFor(
  owner: number,
  recipients: number[],
  id: string,
  plain: Uint8Array,
): Promise<{ envelope: Envelope; ciphertext: Uint8Array } | null> {
  if (recipients.length === 0) return null;
  const me = await myDevice(owner);
  const all = await devicesOf([...new Set([...recipients, owner])]);
  if (recipients.some((r) => (all.get(r) ?? []).length === 0)) return null;

  const contentKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, contentKey, plain as BufferSource));
  const rawKey = new Uint8Array(await crypto.subtle.exportKey("raw", contentKey));

  const keys: Record<string, string> = {};
  for (const [, devs] of all) {
    for (const d of devs) {
      if (d.deviceId === me.deviceId) continue;
      const w = await wrapKey(me.privateKey, d.publicKey, id, me.deviceId, d.deviceId);
      const wiv = crypto.getRandomValues(new Uint8Array(12));
      const wrapped = await crypto.subtle.encrypt({ name: "AES-GCM", iv: wiv }, w, rawKey);
      keys[d.deviceId] = `${b64.from(wiv)}.${b64.from(wrapped)}`;
    }
  }
  rawKey.fill(0);
  return { envelope: { v: 1, dev: me.deviceId, iv: b64.from(iv), keys }, ciphertext };
}

/** Déchiffre un contenu reçu. Échoue si ce PC n'en est pas destinataire ou si le contenu a été modifié. */
export async function decryptFrom(owner: number, sender: number, id: string, envelope: Envelope, ciphertext: Uint8Array): Promise<Uint8Array> {
  const me = await myDevice(owner);
  const mine = envelope.keys[me.deviceId];
  if (!mine) throw new Error("Contenu chiffré pour un autre appareil");
  let senderDevice = (await devicesOf([sender])).get(sender)?.find((d) => d.deviceId === envelope.dev);
  if (!senderDevice) senderDevice = (await devicesOf([sender], true)).get(sender)?.find((d) => d.deviceId === envelope.dev);
  if (!senderDevice) throw new Error("Clé de l'expéditeur introuvable");
  const [wiv, wct] = mine.split(".");
  const w = await wrapKey(me.privateKey, senderDevice.publicKey, id, envelope.dev, me.deviceId);
  const rawKey = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64.to(wiv) as BufferSource }, w, b64.to(wct) as BufferSource);
  const contentKey = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
  return new Uint8Array(
    await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64.to(envelope.iv) as BufferSource }, contentKey, ciphertext as BufferSource),
  );
}

/* ---------- Code de sécurité ---------- */

/**
 * Code à comparer de vive voix avec un ami : s'il est identique des deux côtés, personne
 * (pas même le serveur) n'a remplacé ses clés. Calculé sur toutes les clés de ses appareils.
 */
export async function safetyCode(userId: number): Promise<string | null> {
  const devs = (await devicesOf([userId], true)).get(userId) ?? [];
  if (devs.length === 0) return null;
  const material = devs
    .map((d) => d.publicKey)
    .sort()
    .join("|");
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(material)));
  const groups: string[] = [];
  for (let i = 0; i < 6; i++) {
    const n = ((hash[i * 3] << 16) | (hash[i * 3 + 1] << 8) | hash[i * 3 + 2]) % 100000;
    groups.push(String(n).padStart(5, "0"));
  }
  return groups.join(" ");
}
