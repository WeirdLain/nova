import { presenceLabel } from "../../utils/format";
import { useState } from "react";
import { errorMessage, useSession } from "../../app/SessionState";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Icon } from "../../components/ui/Icon";
import { Input } from "../../components/ui/Input";
import { Menu } from "../../components/ui/Menu";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../components/ui/Toast";
import { api } from "../../net/api";
import type { GroupMember, Role } from "../../net/types";

const roleLabel: Record<Role, string> = { owner: "Propriétaire", admin: "Admin", member: "Membre" };

interface GroupManageModalProps {
  groupId: number | null;
  onClose: () => void;
}

/** Gestion d'un groupe. Les boutons affichés dépendent du rôle ; le serveur revérifie tout. */
export function GroupManageModal({ groupId, onClose }: GroupManageModalProps) {
  if (groupId === null) return null;
  return <ManageContent key={groupId} groupId={groupId} onClose={onClose} />;
}

function ManageContent({ groupId, onClose }: { groupId: number; onClose: () => void }) {
  const notify = useToast();
  const { user, friends, groups, refresh } = useSession();
  const group = groups.find((g) => g.id === groupId);
  const [name, setName] = useState(group?.name ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  // Le groupe a disparu (supprimé, ou on en a été retiré) : on ferme
  if (!group) return null;

  const isOwner = group.myRole === "owner";
  const canManage = group.myRole !== "member";
  const memberIds = new Set(group.members.map((m) => m.id));
  const pendingIds = new Set(group.pending.map((p) => p.id));
  const invitable = friends.filter((f) => !memberIds.has(f.id) && !pendingIds.has(f.id));

  const run = async (action: () => Promise<unknown>, message: string, closeAfter = false) => {
    setBusy(true);
    try {
      await action();
      notify(message);
      await refresh();
      if (closeAfter) onClose();
    } catch (e) {
      notify(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const canRemove = (m: GroupMember) => m.id !== user?.id && (isOwner || (group.myRole === "admin" && m.role === "member"));

  return (
    <Modal
      open
      onClose={onClose}
      title={group.name}
      description={`${group.members.length} membre${group.members.length > 1 ? "s" : ""} · tu es ${roleLabel[group.myRole].toLowerCase()}`}
      footer={
        isOwner ? (
          confirmDelete ? (
            <>
              <span className="manage-confirm">Supprimer définitivement le groupe ?</span>
              <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                Non
              </Button>
              <Button variant="danger" disabled={busy} onClick={() => run(() => api.deleteGroup(group.id), `Groupe « ${group.name} » supprimé`, true)}>
                Oui, supprimer
              </Button>
            </>
          ) : (
            <>
              <Button variant="danger" icon="trash" onClick={() => setConfirmDelete(true)}>
                Supprimer le groupe
              </Button>
              <Button variant="primary" onClick={onClose}>
                Terminé
              </Button>
            </>
          )
        ) : (
          <>
            <Button variant="danger" icon="logOut" disabled={busy} onClick={() => run(() => api.leaveGroup(group.id), `Tu as quitté « ${group.name} »`, true)}>
              Quitter le groupe
            </Button>
            <Button variant="primary" onClick={onClose}>
              Terminé
            </Button>
          </>
        )
      }
    >
      {canManage && (
        <div className="manage-rename">
          <Input label="Nom du groupe" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          <Button
            disabled={busy || !name.trim() || name.trim() === group.name}
            onClick={() => run(() => api.updateGroup(group.id, { name: name.trim() }), "Nom du groupe enregistré")}
          >
            Enregistrer
          </Button>
        </div>
      )}

      <div>
        <p className="field__label">Membres</p>
        <ul className="members">
          {group.members.map((m) => (
            <li key={m.id} className="member">
              <Avatar name={m.username} size={32} status={m.status} />
              <span className="member__text">
                <span className="member__name">
                  {m.username}
                  {m.id === user?.id && <span className="faint"> (toi)</span>}
                </span>
                <span className="member__status">
                  {presenceLabel[m.status]} · #{m.tag}
                </span>
              </span>
              <Badge tone={m.role === "owner" ? "warning" : m.role === "admin" ? "success" : "neutral"}>
                {m.role === "owner" && <Icon name="crown" size={11} />}
                {m.role === "admin" && <Icon name="shield" size={11} />}
                {roleLabel[m.role]}
              </Badge>
              {(canRemove(m) || (isOwner && m.role !== "owner")) && (
                <Menu
                  items={[
                    ...(isOwner && m.role !== "owner"
                      ? [
                          m.role === "admin"
                            ? { label: "Repasser membre", icon: "shield" as const, onSelect: () => run(() => api.setRole(group.id, m.id, "member"), `${m.username} est maintenant membre`) }
                            : { label: "Nommer admin", icon: "shield" as const, onSelect: () => run(() => api.setRole(group.id, m.id, "admin"), `${m.username} est maintenant admin`) },
                        ]
                      : []),
                    ...(canRemove(m)
                      ? [{ label: "Retirer du groupe", icon: "trash" as const, danger: true, onSelect: () => run(() => api.removeMember(group.id, m.id), `${m.username} a été retiré du groupe`) }]
                      : []),
                  ]}
                  trigger={({ toggle }) => (
                    <Button size="sm" variant="ghost" icon="more" iconOnly onClick={toggle}>
                      Gérer le membre
                    </Button>
                  )}
                />
              )}
            </li>
          ))}
          {group.pending.map((p) => (
            <li key={`p${p.id}`} className="member member--pending">
              <Avatar name={p.username} size={32} />
              <span className="member__text">
                <span className="member__name">{p.username}</span>
                <span className="member__status">Invitation envoyée</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {canManage && (
        <div>
          <p className="field__label">Inviter des amis</p>
          {invitable.length === 0 ? (
            <p className="field__hint">Tous tes amis sont déjà dans ce groupe ou invités.</p>
          ) : (
            <div className="pick-list">
              {invitable.map((f) => (
                <div key={f.id} className="pick-row">
                  <Avatar name={f.username} size={28} />
                  <span className="pick-row__name">{f.username}</span>
                  <Button size="sm" icon="userPlus" disabled={busy} onClick={() => run(() => api.invite(group.id, f.id), `Invitation envoyée à ${f.username}`)}>
                    Inviter
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
