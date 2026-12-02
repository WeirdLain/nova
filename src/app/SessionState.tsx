// Session de l'utilisateur connecté : compte, connexion temps réel, amis, demandes, groupes.
// Toutes les données viennent du serveur ; les règles (qui peut inviter, etc.) y sont vérifiées.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ApiError, api, getToken, setToken, wsUrl } from "../net/api";
import { openMedia, parseMediaFrame, receiveMedia } from "../net/media";
import { outbox } from "../net/outbox";
import { notifyWindows, novaInBackground } from "../native/notify";
import { getPrefs } from "./prefs";
import type { Friend, PublicUser, Requests, ServerEvent, ServerGroup } from "../net/types";
import type { Status } from "../types";

/** Statut choisi (« offline » = invisible : connecté mais affiché hors ligne). */
const STATUS_KEY = "nova.statut";
function readStatus(): Status {
  try {
    const s = localStorage.getItem(STATUS_KEY);
    return s === "idle" || s === "dnd" || s === "offline" ? s : "online";
  } catch {
    return "online";
  }
}
const wireStatus = (s: Status) => (s === "offline" ? "invisible" : s);

type Phase = "loading" | "signed-out" | "signed-in";

interface Session {
  phase: Phase;
  user: PublicUser | null;
  /** Connexion temps réel active (présence « en ligne ») */
  connected: boolean;
  friends: Friend[];
  requests: Requests;
  groups: ServerGroup[];
  login: (username: string, password: string) => Promise<void>;
  /** Vrai : compte actif et connecté. Faux : en attente de validation par l'administrateur. */
  register: (username: string, password: string) => Promise<{ user: PublicUser; active: boolean; recoveryCode: string }>;
  /** Mot de passe oublié, avec le code de secours */
  recover: (username: string, code: string, password: string) => Promise<void>;
  /** Code de secours à montrer une seule fois (après inscription ou récupération) */
  recoveryCode: string | null;
  showRecoveryCode: (code: string | null) => void;
  /** Le compte a déjà un code de secours (les comptes créés avant la 0.4.4 n'en ont pas) */
  hasRecoveryCode: boolean;
  /** Mot de passe temporaire donné par l'administrateur : à changer avant tout */
  mustChangePassword: boolean;
  passwordChanged: () => void;
  /** Compte administrateur (le panel d'administration est alors proposé) */
  isAdmin: boolean;
  /** Administrateur : inscriptions à valider */
  pendingRegistrations: number;
  logout: () => Promise<void>;
  /** Recharge amis, demandes et groupes depuis le serveur */
  refresh: () => Promise<void>;
  /** Dernier contenu reçu (pour une notification dans l'interface) */
  lastReceived: { from: string; at: number } | null;
  /** Serveur injoignable au démarrage (la session est gardée) */
  startupError: string | null;
  retry: () => void;
  /** Connexion temps réel partagée (messagerie) */
  realtime: Realtime;
  /** Mon statut, envoyé à mes amis */
  status: Status;
  setStatus: (status: Status) => void;
}

/** Envoi d'un message sur la connexion temps réel, et abonnement aux événements reçus. */
export interface Realtime {
  /** Faux si la connexion n'est pas ouverte (le message n'est pas parti) */
  send: (data: object) => boolean;
  /** Reçoit tous les événements texte (dont « ready » à chaque (re)connexion) */
  subscribe: (listener: (event: ServerEvent) => void) => () => void;
}

const emptyRequests: Requests = { incoming: [], outgoing: [], groupInvites: [] };
const SessionContext = createContext<Session | null>(null);

/** Délais de reconnexion progressifs (ms) */
const RETRY = [1000, 2000, 5000, 10000, 20000];
/** Vérification de la connexion : un « ping » toutes les 20 s… */
const PING_EVERY = 20_000;
/** … et sans réponse à un ping au bout de 25 à 45 s, la connexion est déclarée morte. */
const DEAD_AFTER = 45_000;

/** Envois déjà affichés (un média conservé peut être retransmis après une coupure). */
const SEEN_KEY = "nova.recus";
function loadSeen(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}
function markSeen(seen: string[], id: string) {
  seen.push(id);
  if (seen.length > 200) seen.splice(0, seen.length - 200);
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch {
    /* ignoré */
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>(getToken() ? "loading" : "signed-out");
  const [user, setUser] = useState<PublicUser | null>(null);
  const [connected, setConnected] = useState(false);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<Requests>(emptyRequests);
  const [groups, setGroups] = useState<ServerGroup[]>([]);
  const [lastReceived, setLastReceived] = useState<Session["lastReceived"]>(null);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [attemptKey, setAttemptKey] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [pendingRegistrations, setPendingRegistrations] = useState(0);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [hasRecoveryCode, setHasRecoveryCode] = useState(true);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const userRef = useRef<PublicUser | null>(null);
  userRef.current = user;
  const [status, setStatusState] = useState<Status>(readStatus);
  const statusRef = useRef(status);
  const setStatus = useCallback((s: Status) => {
    statusRef.current = s;
    setStatusState(s);
    try {
      localStorage.setItem(STATUS_KEY, s);
    } catch {
      /* ignoré */
    }
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "status", status: wireStatus(s) }));
  }, []);
  const listenersRef = useRef(new Set<(event: ServerEvent) => void>());
  const realtime = useMemo<Realtime>(
    () => ({
      send: (data) => {
        const ws = wsRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN) return false;
        ws.send(JSON.stringify(data));
        return true;
      },
      subscribe: (listener) => {
        listenersRef.current.add(listener);
        return () => {
          listenersRef.current.delete(listener);
        };
      },
    }),
    [],
  );

  const signOutLocally = useCallback(() => {
    setToken(null);
    setUser(null);
    setFriends([]);
    setRequests(emptyRequests);
    setGroups([]);
    setIsAdmin(false);
    setPendingRegistrations(0);
    setRecoveryCode(null);
    setMustChangePassword(false);
    setPhase("signed-out");
  }, []);

  /** Une session expirée ou révoquée renvoie à l'écran de connexion */
  const guard = useCallback(
    async <T,>(p: Promise<T>): Promise<T | undefined> => {
      try {
        return await p;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) signOutLocally();
        return undefined;
      }
    },
    [signOutLocally],
  );

  // Demandes déjà connues (pour ne notifier que les nouvelles)
  const knownRequests = useRef<Set<string> | null>(null);

  const loadFriends = useCallback(async () => {
    const [f, r] = await Promise.all([guard(api.friends()), guard(api.requests())]);
    if (f) setFriends(f);
    if (r) {
      setRequests(r);
      const keys = [...r.incoming.map((i) => `f${i.id}`), ...r.groupInvites.map((i) => `g${i.id}`)];
      const known = knownRequests.current;
      if (known && novaInBackground() && statusRef.current !== "dnd" && getPrefs().notifyRequests) {
        r.incoming.filter((i) => !known.has(`f${i.id}`)).forEach((i) => notifyWindows("Demande d'ami", `${i.user.username} veut t'ajouter en ami`));
        r.groupInvites
          .filter((i) => !known.has(`g${i.id}`))
          .forEach((i) => notifyWindows("Invitation", `${i.from.username} t'invite dans « ${i.groupName} »`));
      }
      knownRequests.current = new Set(keys);
    }
  }, [guard]);

  const loadGroups = useCallback(async () => {
    const g = await guard(api.groups());
    if (g) setGroups(g);
  }, [guard]);

  const loadMe = useCallback(async () => {
    const me = await guard(api.me());
    if (me) {
      setIsAdmin(me.isAdmin);
      setPendingRegistrations(me.pendingRegistrations ?? 0);
      setHasRecoveryCode(me.hasRecoveryCode !== false);
      setMustChangePassword(me.mustChangePassword === true);
    }
  }, [guard]);

  const refresh = useCallback(async () => {
    await Promise.all([loadFriends(), loadGroups(), loadMe()]);
  }, [loadFriends, loadGroups, loadMe]);

  // Reconnexion automatique au démarrage si un jeton est enregistré
  useEffect(() => {
    if (!getToken()) return;
    setPhase("loading");
    setStartupError(null);
    api
      .me()
      .then((u) => {
        setUser(u);
        setPhase("signed-in");
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) return signOutLocally();
        // Serveur injoignable : on garde la session et on propose de réessayer
        setStartupError(e instanceof Error ? e.message : String(e));
        setPhase("signed-out");
      });
  }, [signOutLocally, attemptKey]);

  const retry = useCallback(() => setAttemptKey((k) => k + 1), []);

  // Serveur injoignable au démarrage (serveur qui redémarre, coupure réseau…) : nouvel essai
  // automatique toutes les 10 secondes, sans attendre un clic.
  useEffect(() => {
    if (!startupError) return;
    const t = setTimeout(retry, 10_000);
    return () => clearTimeout(t);
  }, [startupError, retry]);

  // Données et connexion temps réel tant que l'utilisateur est connecté
  useEffect(() => {
    if (phase !== "signed-in") return;
    refresh();

    let stopped = false;
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastMessage = Date.now();
    const seen = loadSeen();

    const send = (ws: WebSocket, data: object) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
    };

    const open = () => {
      clearTimeout(timer);
      const ws = new WebSocket(wsUrl());
      // Les médias arrivent en trames binaires, les notifications en texte
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;
      lastMessage = Date.now();
      ws.onopen = () => send(ws, { type: "auth", token: getToken(), status: wireStatus(statusRef.current) });
      ws.onmessage = (msg) => {
        lastMessage = Date.now();
        if (msg.data instanceof ArrayBuffer) {
          let parsed: ReturnType<typeof parseMediaFrame>;
          try {
            parsed = parseMediaFrame(msg.data);
          } catch (e) {
            console.error("Trame média illisible", e);
            return;
          }
          const outer = parsed.header;
          const ack = (status: "received" | "displayed") => outer.sendId && send(ws, { type: "ack", sendId: outer.sendId, status });
          // Déjà affiché (retransmission après une coupure) : on confirme sans réafficher
          if (outer.sendId && seen.includes(outer.sendId)) {
            ack("received");
            ack("displayed");
            return;
          }
          const owner = userRef.current?.id ?? 0;
          // Média chiffré de bout en bout : déchiffré ici, puis son type réel est vérifié
          (outer.encrypted ? openMedia(owner, outer, parsed.media) : Promise.resolve(parsed))
            .then(({ header, media, audio }) => {
              ack("received");
              setLastReceived({ from: header.from.username, at: Date.now() });
              return receiveMedia(header, media, audio, { doNotDisturb: statusRef.current === "dnd" }).then((shown) => ({ header, shown }));
            })
            .then(({ header, shown }) => {
              if (statusRef.current !== "dnd" && getPrefs().notifyMedia && novaInBackground()) {
                const what = header.media.mime === "image/gif" ? "un GIF" : header.media.mime.startsWith("video/") ? "une vidéo" : "une image";
                notifyWindows(header.from.username, `t'a envoyé ${what}`);
              }
              if (!shown) return;
              if (header.sendId) markSeen(seen, header.sendId);
              ack("displayed");
            })
            .catch((e) => console.error("Réception impossible", e));
          return;
        }
        let event: ServerEvent;
        try {
          event = JSON.parse(String(msg.data));
        } catch {
          return;
        }
        // Les autres modules (messagerie) reçoivent aussi chaque événement
        queueMicrotask(() => listenersRef.current.forEach((l) => l(event)));
        switch (event.type) {
          case "ready":
            attempt = 0;
            setConnected(true);
            refresh();
            break;
          case "friends":
            loadFriends();
            break;
          case "groups":
            loadGroups();
            break;
          case "presence": {
            const presence = event.status ?? (event.online ? "online" : "offline");
            setFriends((list) => list.map((f) => (f.id === event.userId ? { ...f, online: event.online, status: presence } : f)));
            setGroups((list) =>
              list.map((g) => ({
                ...g,
                members: g.members.map((m) => (m.id === event.userId ? { ...m, online: event.online, status: presence } : m)),
              })),
            );
            break;
          }
          case "admin":
            setPendingRegistrations(event.pending);
            break;
          case "receipt":
            outbox.apply(event.sendId, event.userId, event.status);
            break;
          case "error":
            signOutLocally();
            break;
        }
      };
      ws.onclose = () => {
        if (wsRef.current !== ws) return;
        setConnected(false);
        if (stopped) return;
        timer = setTimeout(open, RETRY[Math.min(attempt++, RETRY.length - 1)]);
      };
    };
    open();

    /** Ferme la connexion actuelle (morte ou douteuse) et en rouvre une tout de suite. */
    const reconnectNow = () => {
      if (stopped) return;
      const old = wsRef.current;
      wsRef.current = null;
      old?.close();
      setConnected(false);
      attempt = 0;
      open();
    };

    // Battement de cœur : détecte une connexion coupée sans prévenir (Wi-Fi perdu, veille
    // de l'ordinateur, changement de réseau), ce que le navigateur ne signale pas toujours.
    // On juge sur la réponse à NOTRE ping (et non sur le silence) : fenêtre cachée près de
    // l'horloge, les minuteries peuvent être ralenties sans que la connexion soit morte.
    let pingSentAt = 0;
    const probe = () => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      const waiting = pingSentAt > 0 && lastMessage < pingSentAt;
      if (waiting && Date.now() - pingSentAt > DEAD_AFTER - PING_EVERY) {
        pingSentAt = 0;
        reconnectNow();
        return;
      }
      if (!waiting) {
        pingSentAt = Date.now();
        send(ws, { type: "ping" });
      }
    };
    const heartbeat = setInterval(probe, PING_EVERY);
    // Retour du réseau, ou sortie de veille : vérification immédiate de la connexion
    const onOnline = () => reconnectNow();
    const onVisible = () => {
      if (document.visibilityState === "visible") probe();
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      stopped = true;
      clearInterval(heartbeat);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      clearTimeout(timer);
      wsRef.current?.close();
      wsRef.current = null;
      setConnected(false);
    };
  }, [phase, refresh, loadFriends, loadGroups, signOutLocally]);

  const login = useCallback(async (username: string, password: string) => {
    const s = await api.login(username, password);
    setStartupError(null);
    setToken(s.token);
    setUser(s.user);
    setMustChangePassword(s.mustChangePassword === true);
    setPhase("signed-in");
  }, []);

  const recover = useCallback(async (username: string, code: string, password: string) => {
    const s = await api.recover(username, code, password);
    setStartupError(null);
    setToken(s.token);
    setUser(s.user);
    setRecoveryCode(s.recoveryCode);
    setHasRecoveryCode(true);
    setMustChangePassword(false);
    setPhase("signed-in");
  }, []);

  const passwordChanged = useCallback(() => setMustChangePassword(false), []);
  const showRecoveryCode = useCallback((code: string | null) => {
    setRecoveryCode(code);
    if (code) setHasRecoveryCode(true);
  }, []);

  const register = useCallback(async (username: string, password: string) => {
    const r = await api.register(username, password);
    setStartupError(null);
    if (r.status === "active" && r.token) {
      setToken(r.token);
      setUser(r.user);
      setRecoveryCode(r.recoveryCode);
      setHasRecoveryCode(true);
      setPhase("signed-in");
      return { user: r.user, active: true, recoveryCode: r.recoveryCode };
    }
    return { user: r.user, active: false, recoveryCode: r.recoveryCode };
  }, []);

  const logout = useCallback(async () => {
    await api.logout().catch(() => {});
    signOutLocally();
  }, [signOutLocally]);

  const value = useMemo(
    () => ({
      phase, user, connected, friends, requests, groups, login, register, recover, logout, refresh, lastReceived, startupError, retry,
      isAdmin, pendingRegistrations, realtime, status, setStatus, recoveryCode, showRecoveryCode, hasRecoveryCode, mustChangePassword, passwordChanged,
    }),
    [
      phase, user, connected, friends, requests, groups, login, register, recover, logout, refresh, lastReceived, startupError, retry,
      isAdmin, pendingRegistrations, realtime, status, setStatus, recoveryCode, showRecoveryCode, hasRecoveryCode, mustChangePassword, passwordChanged,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession doit être utilisé dans <SessionProvider>");
  return ctx;
}

/** Message lisible pour une erreur d'appel au serveur */
export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
