import { useState } from "react";
import { useAppState } from "../../app/AppState";
import { useSendState } from "../../app/SendState";
import { errorMessage, useSession } from "../../app/SessionState";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { Tabs } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/Toast";
import { api } from "../../net/api";
import type { Friend, ServerGroup } from "../../net/types";
import { AddFriendModal } from "./AddFriendModal";
import { CreateGroupModal } from "./CreateGroupModal";
import { FriendCard } from "./FriendCard";
import { GroupManageModal } from "./GroupManageModal";
import { GroupStrip } from "./GroupStrip";
import { RequestsList } from "./RequestsList";
import "./FriendsPage.css";

type Filter = "all" | "online" | "requests";

export function FriendsPage() {
  const notify = useToast();
  const { user, friends, requests, refresh } = useSession();
  const { selection, toggleFriend, selectOnly, openComposer } = useSendState();
  const { openConversation } = useAppState();
  const pendingCount = requests.incoming.length + requests.groupInvites.length;
  const [filter, setFilter] = useState<Filter>(pendingCount > 0 ? "requests" : "all");
  const [query, setQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [managed, setManaged] = useState<ServerGroup | null>(null);

  const online = friends.filter((f) => f.online);
  const q = query.trim().toLowerCase();
  const visible = (filter === "online" ? online : friends).filter(
    (f) => f.username.toLowerCase().includes(q) || f.tag.toLowerCase().includes(q.replace("#", "")),
  );

  const sendTo = (f: Friend) => {
    selectOnly({ friendIds: [f.id] });
    openComposer();
  };

  const remove = async (f: Friend) => {
    try {
      await api.removeFriend(f.id);
      notify(`${f.username} a été retiré de tes amis`, "info");
      refresh();
    } catch (e) {
      notify(errorMessage(e), "error");
    }
  };

  const block = async (f: Friend) => {
    try {
      await api.block(f.id);
      notify(`${f.username} est bloqué. Tu peux le débloquer dans Paramètres > Confidentialité.`, "info");
      refresh();
    } catch (e) {
      notify(errorMessage(e), "error");
    }
  };

  const copyTag = () => {
    navigator.clipboard
      ?.writeText(`#${user?.tag}`)
      .then(() => notify("Identifiant copié"))
      .catch(() => notify(`Ton identifiant : #${user?.tag}`, "info"));
  };

  return (
    <div className="page">
      <PageHeader
        title="Amis & groupes"
        subtitle={`${online.length} ami${online.length > 1 ? "s" : ""} en ligne sur ${friends.length}`}
        actions={
          <>
            <Button icon="plus" onClick={() => setCreateOpen(true)}>
              Nouveau groupe
            </Button>
            <Button variant="primary" icon="userPlus" onClick={() => setAddOpen(true)}>
              Ajouter un ami
            </Button>
          </>
        }
      />

      <div className="page__body friends">
        <div className="my-tag">
          <span className="muted">Ton identifiant, à donner à tes amis :</span>
          <button type="button" className="my-tag__value" onClick={copyTag} title="Copier">
            #{user?.tag}
          </button>
          <Button size="sm" variant="ghost" onClick={copyTag}>
            Copier
          </Button>
        </div>

        <GroupStrip onManage={setManaged} onCreate={() => setCreateOpen(true)} />

        <div className="friends-toolbar">
          <Tabs<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "Amis", count: friends.length },
              { value: "online", label: "En ligne", count: online.length },
              { value: "requests", label: "Demandes", count: pendingCount },
            ]}
          />
          {filter !== "requests" && friends.length > 0 && (
            <Input className="friends-search" icon="search" placeholder="Rechercher un ami…" value={query} onChange={(e) => setQuery(e.target.value)} />
          )}
        </div>

        {filter === "requests" ? (
          <RequestsList />
        ) : friends.length === 0 ? (
          <EmptyState
            icon="userPlus"
            title="Pas encore d'amis"
            text="Demande son identifiant à un ami (par exemple #A7K92X) et ajoute-le."
            action={
              <Button variant="primary" icon="userPlus" onClick={() => setAddOpen(true)}>
                Ajouter un ami
              </Button>
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState icon="search" title="Aucun résultat" text={q ? `Aucun ami ne correspond à « ${query} ».` : "Personne n'est en ligne pour le moment."} />
        ) : (
          <div className="friend-grid">
            {visible.map((f) => (
              <FriendCard
                key={f.id}
                friend={f}
                selected={selection.friendIds.includes(f.id)}
                onToggle={() => toggleFriend(f.id)}
                onSend={() => sendTo(f)}
                onMessage={() => openConversation(`u:${f.id}`)}
                onRemove={() => remove(f)}
                onBlock={() => block(f)}
              />
            ))}
          </div>
        )}
      </div>

      <AddFriendModal open={addOpen} onClose={() => setAddOpen(false)} />
      <CreateGroupModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <GroupManageModal groupId={managed?.id ?? null} onClose={() => setManaged(null)} />
    </div>
  );
}
