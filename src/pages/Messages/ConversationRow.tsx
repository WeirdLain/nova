import { useMessaging } from "../../app/MessagingState";
import { useSession } from "../../app/SessionState";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { formatRelative } from "../../utils/format";
import type { ConversationInfo } from "./conversationInfo";

interface ConversationRowProps {
  info: ConversationInfo;
  active: boolean;
  onClick: () => void;
}

export function ConversationRow({ info, active, onClick }: ConversationRowProps) {
  const { user } = useSession();
  const { byConversation, unread } = useMessaging();
  const list = byConversation(info.conv);
  const last = list[list.length - 1];
  const count = unread(info.conv);
  const prefix = !last ? "" : last.authorId === user?.id ? "Toi : " : info.kind === "group" ? `${last.authorName} : ` : "";

  return (
    <button type="button" className={`list-row conv-row ${active ? "list-row--active" : ""}`} onClick={onClick}>
      <Avatar name={info.name} size={38} status={info.status} color={info.color} square={info.kind === "group"} />
      <span className="list-row__text">
        <span className="conv-row__top">
          <span className={`list-row__title truncate ${count ? "conv-row__title--unread" : ""}`}>{info.name}</span>
          {last && <span className="conv-row__time">{formatRelative(new Date(last.sentAt).toISOString())}</span>}
        </span>
        <span className="conv-row__bottom">
          <span className="list-row__sub truncate">
            {last ? (
              <>
                {prefix}
                {last.text}
              </>
            ) : (
              "Aucun message"
            )}
          </span>
          {count > 0 && <Badge>{count}</Badge>}
        </span>
      </span>
    </button>
  );
}
