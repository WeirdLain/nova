import { presenceLabel } from "../../utils/format";
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import { Icon } from "../../components/ui/Icon";
import { Menu } from "../../components/ui/Menu";
import type { Friend } from "../../net/types";

interface FriendCardProps {
  friend: Friend;
  selected: boolean;
  onToggle: () => void;
  onSend: () => void;
  onMessage: () => void;
  onRemove: () => void;
  onBlock: () => void;
}

/** Carte d'ami : clic = sélectionner comme destinataire, bouton = envoyer directement. */
export function FriendCard({ friend, selected, onToggle, onSend, onMessage, onRemove, onBlock }: FriendCardProps) {
  return (
    <div className={`friend-card ${selected ? "friend-card--on" : ""} ${friend.online ? "" : "friend-card--offline"}`}>
      <button type="button" className="friend-card__select" onClick={onToggle} aria-pressed={selected}>
        <span className="friend-card__check">
          <Icon name="check" size={12} strokeWidth={3} />
        </span>
        <Avatar name={friend.username} size={56} status={friend.status} />
        <span className="friend-card__name truncate">{friend.username}</span>
        <span className="friend-card__status truncate">
          {presenceLabel[friend.status]} · #{friend.tag}
        </span>
      </button>

      <div className="friend-card__actions">
        <Button size="sm" variant="primary" icon="send" onClick={onSend} className="friend-card__send">
          Envoyer
        </Button>
        <Button size="sm" variant="ghost" icon="message" iconOnly onClick={onMessage}>
          Écrire à {friend.username}
        </Button>
        <Menu
          items={[
            { label: "Retirer des amis", icon: "trash", danger: true, onSelect: onRemove },
            { label: "Bloquer", icon: "shield", danger: true, onSelect: onBlock },
          ]}
          trigger={({ toggle }) => (
            <Button size="sm" variant="ghost" icon="more" iconOnly onClick={toggle}>
              Plus d'options
            </Button>
          )}
        />
      </div>
    </div>
  );
}
