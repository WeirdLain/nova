import { useAppState } from "../../app/AppState";
import { useSendState } from "../../app/SendState";
import { useSession } from "../../app/SessionState";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import "./RecipientPicker.css";

interface RecipientPickerProps {
  size?: "md" | "sm";
}

/** Sélection rapide des destinataires : un ami, plusieurs amis, ou un groupe entier. */
export function RecipientPicker({ size = "md" }: RecipientPickerProps) {
  const { friends, groups } = useSession();
  const { navigate } = useAppState();
  const { selection, toggleFriend, toggleGroup, closeComposer } = useSendState();

  // Amis connectés en premier
  const people = [...friends].sort((a, b) => Number(b.online) - Number(a.online) || a.username.localeCompare(b.username));

  if (friends.length === 0 && groups.length === 0) {
    return (
      <div className="recipients__empty">
        <p className="muted">Ajoute des amis avec leur identifiant pour leur envoyer des contenus.</p>
        <Button
          size="sm"
          icon="userPlus"
          onClick={() => {
            closeComposer();
            navigate("friends");
          }}
        >
          Ajouter un ami
        </Button>
      </div>
    );
  }

  return (
    <div className={`recipients recipients--${size}`}>
      <div className="recipients__people">
        {people.map((f) => {
          const on = selection.friendIds.includes(f.id);
          return (
            <button
              key={f.id}
              type="button"
              className={`person ${on ? "person--on" : ""} ${f.online ? "" : "person--offline"}`}
              onClick={() => toggleFriend(f.id)}
              aria-pressed={on}
              title={f.online ? `${f.username} — en ligne` : `${f.username} — hors ligne (recevra le contenu à sa reconnexion si tu choisis de le garder)`}
            >
              <span className="person__avatar">
                <Avatar name={f.username} size={size === "md" ? 52 : 40} status={f.status} />
                <span className="person__check">
                  <Icon name="check" size={12} strokeWidth={3} />
                </span>
              </span>
              <span className="person__name truncate">{f.username}</span>
            </button>
          );
        })}
      </div>

      {groups.length > 0 && (
        <div className="recipients__groups">
          {groups.map((g) => {
            const on = selection.groupIds.includes(g.id);
            return (
              <button
                key={g.id}
                type="button"
                className={`group-chip ${on ? "group-chip--on" : ""}`}
                style={{ ["--chip" as string]: g.color }}
                onClick={() => toggleGroup(g.id)}
                aria-pressed={on}
              >
                <span className="group-chip__dot" />
                {g.name}
                <span className="group-chip__count">{g.members.length}</span>
                {on && <Icon name="check" size={13} strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
