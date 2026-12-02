import { useEffect, useMemo, useState } from "react";
import { useAppState } from "../../app/AppState";
import { useMessaging } from "../../app/MessagingState";
import { useSession } from "../../app/SessionState";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { ChatView } from "./ChatView";
import { ConversationRow } from "./ConversationRow";
import { friendInfo, groupInfo, orphanInfo, type ConversationInfo } from "./conversationInfo";
import "./MessagesPage.css";

export function MessagesPage() {
  const { user, friends, groups } = useSession();
  const { activeConversation, openConversation, navigate } = useAppState();
  const { messages, byConversation, markRead } = useMessaging();
  const [query, setQuery] = useState("");
  const me = user?.id ?? 0;

  // Toutes les conversations possibles : chaque ami, chaque groupe, plus les anciennes
  // conversations gardées en local (ami retiré, groupe quitté)
  const all = useMemo<ConversationInfo[]>(() => {
    const list = [...friends.map(friendInfo), ...groups.map(groupInfo)];
    const known = new Set(list.map((c) => c.conv));
    const orphans = [...new Set(messages.map((m) => m.conv))].filter((c) => !known.has(c));
    return [...list, ...orphans.map((c) => orphanInfo(c, byConversation(c), me))];
  }, [friends, groups, messages, byConversation, me]);

  const lastAt = (conv: string) => {
    const list = byConversation(conv);
    return list[list.length - 1]?.sentAt ?? 0;
  };
  const sorted = [...all].sort((a, b) => lastAt(b.conv) - lastAt(a.conv) || a.name.localeCompare(b.name));
  const active = all.find((c) => c.conv === activeConversation) ?? sorted.find((c) => lastAt(c.conv) > 0) ?? sorted[0];
  const activeCount = active ? byConversation(active.conv).length : 0;

  // Ouvrir une conversation (ou y recevoir un message) la marque comme lue
  useEffect(() => {
    if (active) markRead(active.conv);
  }, [active?.conv, activeCount, markRead]);

  const q = query.trim().toLowerCase();
  const filtered = sorted.filter((c) => c.name.toLowerCase().includes(q));
  const direct = filtered.filter((c) => c.kind === "direct");
  const grouped = filtered.filter((c) => c.kind === "group");

  const renderSection = (label: string, items: ConversationInfo[]) =>
    items.length > 0 && (
      <>
        <p className="section-label">{label}</p>
        {items.map((c) => (
          <ConversationRow key={c.conv} info={c} active={c.conv === active?.conv} onClick={() => openConversation(c.conv)} />
        ))}
      </>
    );

  return (
    <div className="page">
      <PageHeader title="Messages" subtitle="Les messages restent sur ton PC : le serveur les transmet sans les garder." />
      {all.length === 0 ? (
        <div className="page__body">
          <EmptyState
            icon="message"
            title="Aucune conversation"
            text="Ajoute un ami ou rejoins un groupe pour commencer à discuter."
            action={<Button onClick={() => navigate("friends")}>Amis et groupes</Button>}
          />
        </div>
      ) : (
        <div className="split">
          <div className="split__list">
            <div className="conv-search">
              <Input icon="search" placeholder="Rechercher une conversation…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <div className="conv-list">
              {renderSection("Messages privés", direct)}
              {renderSection("Groupes", grouped)}
              {filtered.length === 0 && <p className="conv-none">Aucune conversation trouvée.</p>}
            </div>
          </div>

          <div className="split__detail">{active && <ChatView key={active.conv} info={active} />}</div>
        </div>
      )}
    </div>
  );
}
