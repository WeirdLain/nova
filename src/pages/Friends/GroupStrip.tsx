import { useAppState } from "../../app/AppState";
import { useSendState } from "../../app/SendState";
import { useSession } from "../../app/SessionState";
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import type { ServerGroup } from "../../net/types";

interface GroupStripProps {
  onManage: (group: ServerGroup) => void;
  onCreate: () => void;
}

const roleShort = { owner: "Propriétaire", admin: "Admin", member: "Membre" } as const;

/** Rangée compacte de groupes : envoyer à tout le groupe en un clic. */
export function GroupStrip({ onManage, onCreate }: GroupStripProps) {
  const { groups } = useSession();
  const { selectOnly, openComposer } = useSendState();
  const { openConversation } = useAppState();

  return (
    <section className="group-strip" aria-label="Groupes">
      {groups.map((g) => {
        const online = g.members.filter((m) => m.online).length;
        return (
          <div key={g.id} className="group-card">
            <div className="group-card__top">
              <Avatar name={g.name} size={40} color={g.color} square />
              <div className="group-card__text">
                <span className="group-card__name truncate">{g.name}</span>
                <span className="group-card__stack">
                  <span className="group-card__avatars">
                    {g.members.slice(0, 4).map((m) => (
                      <span key={m.id} className="group-card__member">
                        <Avatar name={m.username} size={20} />
                      </span>
                    ))}
                  </span>
                  <span className="faint">
                    {g.members.length} membre{g.members.length > 1 ? "s" : ""} · {online} en ligne · {roleShort[g.myRole]}
                  </span>
                </span>
              </div>
            </div>
            <div className="group-card__actions">
              <Button
                size="sm"
                variant="primary"
                icon="send"
                disabled={g.members.length < 2}
                title={g.members.length < 2 ? "Invite des amis dans ce groupe d'abord" : undefined}
                onClick={() => {
                  selectOnly({ groupIds: [g.id] });
                  openComposer();
                }}
              >
                Envoyer au groupe
              </Button>
              <Button size="sm" variant="ghost" icon="message" iconOnly onClick={() => openConversation(`g:${g.id}`)}>
                Écrire dans le groupe
              </Button>
              <Button size="sm" variant="ghost" icon="settings" iconOnly onClick={() => onManage(g)}>
                Gérer le groupe
              </Button>
            </div>
          </div>
        );
      })}
      {groups.length === 0 && (
        <button type="button" className="group-new" onClick={onCreate}>
          <span className="group-new__icon">+</span>
          Crée ton premier groupe
        </button>
      )}
    </section>
  );
}
