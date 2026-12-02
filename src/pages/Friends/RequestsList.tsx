import { useState } from "react";
import { errorMessage, useSession } from "../../app/SessionState";
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { useToast } from "../../components/ui/Toast";
import { api } from "../../net/api";

/** Demandes d'ami reçues et envoyées, invitations de groupe reçues. */
export function RequestsList() {
  const notify = useToast();
  const { requests, refresh } = useSession();
  const [busy, setBusy] = useState<string | null>(null);

  const act = async (key: string, action: () => Promise<unknown>, message: string) => {
    setBusy(key);
    try {
      await action();
      notify(message);
      await refresh();
    } catch (e) {
      notify(errorMessage(e), "error");
    } finally {
      setBusy(null);
    }
  };

  const { incoming, outgoing, groupInvites } = requests;
  if (!incoming.length && !outgoing.length && !groupInvites.length) {
    return <EmptyState icon="clock" title="Aucune demande en attente" />;
  }

  return (
    <div className="pending-list">
      {groupInvites.map((inv) => (
        <div key={`g${inv.id}`} className="pending-row">
          <Avatar name={inv.groupName} size={40} color={inv.groupColor} square />
          <div className="pending-row__text">
            <span className="pending-row__name">{inv.groupName}</span>
            <span className="faint">{inv.from.username} t'invite dans ce groupe</span>
          </div>
          <Button
            size="sm"
            variant="primary"
            icon="check"
            disabled={busy === `g${inv.id}`}
            onClick={() => act(`g${inv.id}`, () => api.acceptInvite(inv.id), `Tu as rejoint « ${inv.groupName} »`)}
          >
            Rejoindre
          </Button>
          <Button size="sm" variant="ghost" icon="x" iconOnly onClick={() => act(`g${inv.id}`, () => api.declineInvite(inv.id), "Invitation refusée")}>
            Refuser
          </Button>
        </div>
      ))}

      {incoming.map((r) => (
        <div key={`i${r.id}`} className="pending-row">
          <Avatar name={r.user.username} size={40} />
          <div className="pending-row__text">
            <span className="pending-row__name">{r.user.username}</span>
            <span className="faint">#{r.user.tag} veut t'ajouter en ami</span>
          </div>
          <Button
            size="sm"
            variant="primary"
            icon="check"
            disabled={busy === `i${r.id}`}
            onClick={() => act(`i${r.id}`, () => api.acceptRequest(r.id), `${r.user.username} fait maintenant partie de tes amis`)}
          >
            Accepter
          </Button>
          <Button size="sm" variant="ghost" icon="x" iconOnly onClick={() => act(`i${r.id}`, () => api.declineRequest(r.id), "Demande refusée")}>
            Refuser
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon="shield"
            iconOnly
            onClick={() => act(`i${r.id}`, () => api.block(r.user.id), `${r.user.username} est bloqué : il ne pourra plus t'ajouter`)}
          >
            Refuser et bloquer
          </Button>
        </div>
      ))}

      {outgoing.map((r) => (
        <div key={`o${r.id}`} className="pending-row pending-row--outgoing">
          <Avatar name={r.user.username} size={40} />
          <div className="pending-row__text">
            <span className="pending-row__name">{r.user.username}</span>
            <span className="faint">Demande envoyée, en attente de réponse</span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => act(`o${r.id}`, () => api.cancelRequest(r.id), "Demande annulée")}>
            Annuler
          </Button>
        </div>
      ))}
    </div>
  );
}
