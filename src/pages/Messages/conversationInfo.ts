// Nom, couleur et statut à afficher pour une conversation (données réelles du serveur).
import { presenceLabel } from "../../utils/format";
import type { Friend, ServerGroup } from "../../net/types";
import type { StoredMessage } from "../../net/chatStore";
import type { Status } from "../../types";

export interface ConversationInfo {
  conv: string;
  kind: "direct" | "group";
  name: string;
  subtitle: string;
  status?: Status;
  color?: string;
  /** Ami ou groupe toujours présent (on peut lui écrire) */
  reachable: boolean;
}

export function friendInfo(f: Friend): ConversationInfo {
  return {
    conv: `u:${f.id}`,
    kind: "direct",
    name: f.username,
    subtitle: `#${f.tag} · ${presenceLabel[f.status].toLowerCase()}`,
    status: f.status,
    reachable: true,
  };
}

export function groupInfo(g: ServerGroup): ConversationInfo {
  const online = g.members.filter((m) => m.online).length;
  return {
    conv: `g:${g.id}`,
    kind: "group",
    name: g.name,
    subtitle: `${g.members.length} membre${g.members.length > 1 ? "s" : ""} · ${online} en ligne`,
    color: g.color,
    reachable: true,
  };
}

/** Conversation gardée en local avec quelqu'un qui n'est plus ami (ou un groupe quitté). */
export function orphanInfo(conv: string, messages: StoredMessage[], me: number): ConversationInfo {
  const group = conv.startsWith("g:");
  const other = messages.find((m) => m.authorId !== me)?.authorName;
  return {
    conv,
    kind: group ? "group" : "direct",
    name: group ? "Groupe quitté" : (other ?? "Ancien ami"),
    subtitle: "Historique gardé sur ce PC · plus de nouveaux messages possibles",
    reachable: false,
  };
}
