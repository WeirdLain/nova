import { useSession } from "../../app/SessionState";
import { useMessaging } from "../../app/MessagingState";
import { Avatar } from "../../components/ui/Avatar";
import type { StoredMessage } from "../../net/chatStore";
import { formatDay, formatTime } from "../../utils/format";
import type { ConversationInfo } from "./conversationInfo";

/** Deux messages du même auteur à moins de 5 minutes d'écart sont regroupés. */
const GROUP_WINDOW_MS = 5 * 60_000;

const iso = (ms: number) => new Date(ms).toISOString();

function sameDay(a: number, b: number) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

function startsBlock(msg: StoredMessage, prev: StoredMessage | undefined): boolean {
  if (!prev) return true;
  if (prev.authorId !== msg.authorId) return true;
  if (!sameDay(prev.sentAt, msg.sentAt)) return true;
  return msg.sentAt - prev.sentAt > GROUP_WINDOW_MS;
}

const statusText: Record<StoredMessage["status"], string> = {
  sending: "Envoi…",
  sent: "Envoyé",
  delivered: "Distribué",
  failed: "Échec",
  received: "",
};

export function MessageList({ info, messages }: { info: ConversationInfo; messages: StoredMessage[] }) {
  const { user } = useSession();
  const { retry } = useMessaging();
  const me = user?.id ?? 0;
  // État affiché sous mon dernier message (et sous chaque message en échec)
  const lastMine = [...messages].reverse().find((m) => m.authorId === me);

  return (
    <div className="messages">
      <div className="messages__intro">
        <Avatar name={info.name} size={64} color={info.color} square={info.kind === "group"} />
        <h3>{info.name}</h3>
        <p className="muted">
          {info.kind === "group" ? `C'est le début du groupe ${info.name}.` : `C'est le début de ta conversation avec ${info.name}.`}
        </p>
      </div>

      {messages.map((msg, i) => {
        const prev = messages[i - 1];
        const newDay = !prev || !sameDay(prev.sentAt, msg.sentAt);
        const head = startsBlock(msg, prev);
        const mine = msg.authorId === me;
        const showStatus = mine && (msg.status === "failed" || msg.id === lastMine?.id);

        return (
          <div key={msg.id}>
            {newDay && (
              <div className="day-sep">
                <span>{formatDay(iso(msg.sentAt))}</span>
              </div>
            )}
            <div className={`msg ${head ? "msg--head" : ""} ${msg.status === "sending" ? "msg--pending" : ""}`}>
              <div className="msg__gutter">
                {head ? <Avatar name={msg.authorName} size={38} /> : <span className="msg__hover-time">{formatTime(iso(msg.sentAt))}</span>}
              </div>
              <div className="msg__content">
                {head && (
                  <div className="msg__meta">
                    <span className={`msg__author ${mine ? "msg__author--me" : ""}`}>{msg.authorName}</span>
                    <span className="msg__time">{formatTime(iso(msg.sentAt))}</span>
                  </div>
                )}
                <p className={`msg__text selectable ${msg.unreadable ? "msg__text--unreadable" : ""}`}>{msg.text}</p>
                {showStatus && (
                  <p className={`msg__status ${msg.status === "failed" ? "msg__status--failed" : ""}`}>
                    {msg.status === "failed" ? (
                      <>
                        Non envoyé{msg.error ? ` : ${msg.error}` : ""} ·{" "}
                        <button type="button" className="msg__retry" onClick={() => retry(msg.id)}>
                          Réessayer
                        </button>
                      </>
                    ) : (
                      <>
                        {info.kind === "group" && msg.status === "delivered" ? "Envoyé" : statusText[msg.status]}
                        {msg.e2e === false && " · non chiffré (un destinataire n'a pas la dernière version)"}
                      </>
                    )}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
