// Appels au serveur Nova (REST). Le jeton de session est ajouté automatiquement.
import type { Friend, PublicUser, Requests, Role, SendMeta, SendResult, ServerGroup } from "./types";

const SERVER_KEY = "nova.serveur";
const TOKEN_KEY = "nova.session";
/**
 * Serveur par défaut, fixé à la construction (variable VITE_NOVA_SERVER, par exemple dans un
 * fichier .env.local non publié). Sans elle, l'adresse se saisit à l'écran de connexion.
 */
export const DEFAULT_SERVER: string = import.meta.env.VITE_NOVA_SERVER || "";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* stockage indisponible */
  }
}

/** Adresse du serveur (modifiable à l'écran de connexion et dans les paramètres). */
export function getServerUrl(): string {
  return (read(SERVER_KEY) || DEFAULT_SERVER).replace(/\/+$/, "");
}
export function setServerUrl(url: string) {
  write(SERVER_KEY, url.trim() || null);
}
export function wsUrl(): string {
  return getServerUrl().replace(/^http/, "ws") + "/ws";
}

// Version de développement uniquement : session de test fournie au lancement (VITE_NOVA_TOKEN)
let token: string | null = read(TOKEN_KEY) ?? (import.meta.env.DEV ? import.meta.env.VITE_NOVA_TOKEN || null : null);
export const getToken = () => token;
export function setToken(t: string | null) {
  token = t;
  write(TOKEN_KEY, t);
}

/** Erreur renvoyée par le serveur (message en français prêt à afficher). */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  // Un formulaire (envoi de fichier) part tel quel ; le reste en JSON
  const isForm = body instanceof FormData;
  if (!getServerUrl()) throw new ApiError(0, "Indique d'abord l'adresse du serveur Nova (en bas de l'écran de connexion)");
  try {
    res = await fetch(getServerUrl() + path, {
      method,
      headers: {
        ...(isForm ? {} : { "content-type": "application/json" }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, `Impossible de joindre le serveur (${getServerUrl()})`);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Erreur ${res.status}`);
  return data as T;
}

interface Session {
  token: string;
  user: PublicUser;
  /** Mot de passe temporaire donné par l'administrateur : à changer tout de suite */
  mustChangePassword?: boolean;
}

/** Qui peut faire apparaître des contenus sur mon écran / m'envoyer une demande d'ami */
export type ScreenAccess = "everyone" | "friends" | "nobody";
export type RequestAccess = "everyone" | "friends_of_friends" | "nobody";
export interface Privacy {
  screenAccess: ScreenAccess;
  requestAccess: RequestAccess;
  showStatus: boolean;
}

export const api = {
  // Comptes
  checkUsername: (username: string) =>
    call<{ valid: boolean; available: boolean }>("GET", `/api/auth/check?username=${encodeURIComponent(username)}`),
  /** Crée un compte : actif tout de suite (avec session) ou en attente de validation. */
  register: (username: string, password: string) =>
    call<{ status: "pending" | "active"; user: PublicUser; token?: string; recoveryCode: string }>("POST", "/api/auth/register", { username, password }),
  /** Mot de passe oublié : nom + code de secours + nouveau mot de passe (renvoie un nouveau code) */
  recover: (username: string, code: string, password: string) =>
    call<Session & { recoveryCode: string }>("POST", "/api/auth/recover", { username, code, password }),
  login: (username: string, password: string) => call<Session>("POST", "/api/auth/login", { username, password }),
  logout: () => call<unknown>("POST", "/api/auth/logout"),
  me: () =>
    call<PublicUser & { isAdmin: boolean; pendingRegistrations: number | null; hasRecoveryCode: boolean; mustChangePassword: boolean }>(
      "GET",
      "/api/me",
    ),
  logoutAll: () => call<unknown>("POST", "/api/auth/logout-all"),

  // Mon compte
  changePassword: (current: string, password: string) => call<unknown>("POST", "/api/account/password", { current, password }),
  newRecoveryCode: (password: string) => call<{ recoveryCode: string }>("POST", "/api/account/recovery-code", { password }),
  deleteAccount: (password: string) => call<unknown>("POST", "/api/account/delete", { password }),
  privacy: () => call<Privacy>("GET", "/api/account/privacy"),
  setPrivacy: (patch: Partial<Privacy>) => call<Privacy>("PUT", "/api/account/privacy", patch),
  blocks: () => call<PublicUser[]>("GET", "/api/blocks"),
  block: (userId: number) => call<unknown>("POST", "/api/blocks", { userId }),
  unblock: (userId: number) => call<unknown>("DELETE", `/api/blocks/${userId}`),

  // Amis
  friends: () => call<Friend[]>("GET", "/api/friends"),
  requests: () => call<Requests>("GET", "/api/requests"),
  addFriend: (tag: string) => call<{ status: "requested" | "friends"; user: PublicUser }>("POST", "/api/requests", { tag }),
  acceptRequest: (id: number) => call<unknown>("POST", `/api/requests/${id}/accept`),
  declineRequest: (id: number) => call<unknown>("POST", `/api/requests/${id}/decline`),
  cancelRequest: (id: number) => call<unknown>("DELETE", `/api/requests/${id}`),
  removeFriend: (id: number) => call<unknown>("DELETE", `/api/friends/${id}`),

  // Groupes
  groups: () => call<ServerGroup[]>("GET", "/api/groups"),
  createGroup: (name: string, color: string) => call<ServerGroup>("POST", "/api/groups", { name, color }),
  updateGroup: (id: number, patch: { name?: string; color?: string }) => call<ServerGroup>("PATCH", `/api/groups/${id}`, patch),
  deleteGroup: (id: number) => call<unknown>("DELETE", `/api/groups/${id}`),
  leaveGroup: (id: number) => call<unknown>("POST", `/api/groups/${id}/leave`),
  invite: (groupId: number, userId: number) => call<unknown>("POST", `/api/groups/${groupId}/invites`, { userId }),
  acceptInvite: (id: number) => call<unknown>("POST", `/api/invites/${id}/accept`),
  declineInvite: (id: number) => call<unknown>("POST", `/api/invites/${id}/decline`),
  removeMember: (groupId: number, userId: number) => call<unknown>("DELETE", `/api/groups/${groupId}/members/${userId}`),
  setRole: (groupId: number, userId: number, role: Exclude<Role, "owner">) =>
    call<unknown>("PATCH", `/api/groups/${groupId}/members/${userId}`, { role }),

  // Chiffrement de bout en bout : clés PUBLIQUES des appareils
  putKey: (deviceId: string, publicKey: string) => call<unknown>("PUT", "/api/keys", { deviceId, publicKey }),
  keys: (userIds: number[]) =>
    call<Record<string, { deviceId: string; publicKey: string }[]>>("GET", `/api/keys?users=${userIds.join(",")}`),

  // Envoi : description + fichiers bruts (binaire, sans conversion base64)
  send: (meta: SendMeta, media: Blob, audio?: Blob) => {
    const form = new FormData();
    form.append("meta", JSON.stringify(meta));
    form.append("media", media);
    if (audio) form.append("audio", audio);
    return call<SendResult>("POST", "/api/send", form);
  },
};
