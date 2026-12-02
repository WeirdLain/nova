// Appels à l'administration du serveur Nova.
// L'administration est servie sur un port SÉPARÉ, joignable uniquement depuis le réseau local
// (jamais par Internet). La session d'administration reste en mémoire : elle disparaît quand
// l'application se ferme ou se recharge, et dure au plus 8 heures.
import { ApiError } from "./api";

const ADMIN_KEY = "nova.administration";

export type AccountStatus = "pending" | "active" | "suspended";

export interface AdminUserRow {
  id: number;
  username: string;
  tag: string;
  status: AccountStatus;
  isAdmin: boolean;
  createdAt: number;
  lastLogin: number | null;
  online: boolean;
}

export interface AdminGroupRow {
  id: number;
  name: string;
  color: string;
  createdAt: number;
  owner: string | null;
  members: number;
}

export interface SecurityEvent {
  at: number;
  kind: string;
  username: string | null;
  ip: string | null;
  detail: string | null;
}

export interface ServerSettings {
  registrationsOpen: boolean;
  /** Vrai : un compte est actif dès l'inscription (pas de validation manuelle) */
  autoApprove: boolean;
  maxMediaMb: number;
  maxAudioMb: number;
  maxConcurrentSends: number;
  sendsPerMinute: number;
  backupsKept: number;
  logRetentionDays: number;
  queueHours: number;
  queueMaxMb: number;
  queueUserMb: number;
  /** Médias actuellement gardés pour des destinataires hors ligne */
  queueUsage: { items: number; bytes: number };
}

export interface Overview {
  pending: number;
  active: number;
  suspended: number;
  groups: number;
  registrationsOpen: boolean;
}

/** Adresse par défaut du panneau d'administration (réseau local), fixée à la construction. */
function defaultAdminUrl(): string {
  return import.meta.env.VITE_NOVA_ADMIN_URL || "http://127.0.0.1:8791";
}

export function getAdminUrl(): string {
  try {
    return (localStorage.getItem(ADMIN_KEY) || defaultAdminUrl()).replace(/\/+$/, "");
  } catch {
    return defaultAdminUrl();
  }
}

export function setAdminUrl(url: string) {
  try {
    if (url.trim()) localStorage.setItem(ADMIN_KEY, url.trim());
    else localStorage.removeItem(ADMIN_KEY);
  } catch {
    /* stockage indisponible */
  }
}

let adminToken: string | null = null;
export const hasAdminSession = () => adminToken !== null;

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(getAdminUrl() + path, {
      method,
      headers: { "content-type": "application/json", ...(adminToken ? { authorization: `Bearer ${adminToken}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, `Administration injoignable (${getAdminUrl()}). Elle n'est accessible que depuis ton réseau local.`);
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401 && path !== "/admin/login") adminToken = null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Erreur ${res.status}`);
  return data as T;
}

export const adminApi = {
  login: async (username: string, password: string, code: string) => {
    const r = await call<{ token: string }>("POST", "/admin/login", { username, password, code });
    adminToken = r.token;
  },
  logout: async () => {
    await call("POST", "/admin/logout").catch(() => {});
    adminToken = null;
  },
  overview: () => call<Overview>("GET", "/admin/overview"),
  users: (status?: AccountStatus) => call<AdminUserRow[]>("GET", `/admin/users${status ? `?status=${status}` : ""}`),
  approve: (id: number) => call("POST", `/admin/users/${id}/approve`),
  suspend: (id: number) => call("POST", `/admin/users/${id}/suspend`),
  remove: (id: number) => call("DELETE", `/admin/users/${id}`),
  /** Mot de passe oublié et code de secours perdu : mot de passe temporaire à transmettre */
  resetPassword: (id: number) => call<{ password: string }>("POST", `/admin/users/${id}/reset-password`),
  groups: () => call<AdminGroupRow[]>("GET", "/admin/groups"),
  removeGroup: (id: number) => call("DELETE", `/admin/groups/${id}`),
  logs: (limit = 300) => call<SecurityEvent[]>("GET", `/admin/logs?limit=${limit}`),
  settings: () => call<ServerSettings>("GET", "/admin/settings"),
  updateSettings: (patch: { registrationsOpen?: boolean; autoApprove?: boolean }) => call<ServerSettings>("PATCH", "/admin/settings", patch),
};
