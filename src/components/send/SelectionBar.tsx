import { selectionCount, useSendState } from "../../app/SendState";
import { useSession } from "../../app/SessionState";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import "./SelectionBar.css";

/** Barre flottante : rappelle les destinataires choisis et mène au studio d'envoi. */
export function SelectionBar() {
  const { friends, groups } = useSession();
  const { selection, clearSelection, openComposer, composer } = useSendState();
  const count = selectionCount(selection);
  if (count === 0 || composer) return null;

  const avatars = [
    ...selection.groupIds.map((id) => groups.find((g) => g.id === id)).map((g) => g && { key: `g${g.id}`, name: g.name, color: g.color, square: true }),
    ...selection.friendIds.map((id) => friends.find((f) => f.id === id)).map((f) => f && { key: `f${f.id}`, name: f.username, color: undefined, square: false }),
  ].filter(Boolean) as { key: string; name: string; color?: string; square: boolean }[];

  return (
    <div className="selection-bar" role="region" aria-label="Destinataires sélectionnés">
      <div className="selection-bar__avatars">
        {avatars.slice(0, 5).map((a) => (
          <span key={a.key} className="selection-bar__avatar">
            <Avatar name={a.name} size={30} color={a.color} square={a.square} />
          </span>
        ))}
      </div>
      <span className="selection-bar__text">
        <strong>{count}</strong> destinataire{count > 1 ? "s" : ""}
      </span>
      <Button variant="primary" icon="send" onClick={() => openComposer()}>
        Choisir le contenu
      </Button>
      <Button variant="ghost" icon="x" iconOnly size="sm" onClick={clearSelection}>
        Vider la sélection
      </Button>
    </div>
  );
}
