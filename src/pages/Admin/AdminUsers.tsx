import { useState } from "react";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import type { ConfirmRequest } from "../../components/ui/ConfirmDialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { Modal } from "../../components/ui/Modal";
import { StatusDot } from "../../components/ui/StatusDot";
import { adminApi, type AccountStatus, type AdminUserRow } from "../../net/admin";
import { formatDate } from "./format";

interface AdminUsersProps {
  status: AccountStatus;
  users: AdminUserRow[];
  /** Exécute une action puis recharge les listes */
  run: (action: () => Promise<unknown>, message: string) => Promise<void>;
  confirm: (request: ConfirmRequest) => void;
}

const emptyText: Record<AccountStatus, string> = {
  pending: "Aucune inscription en attente.",
  active: "Aucun utilisateur actif.",
  suspended: "Aucun compte suspendu.",
};

/** Tableau des comptes d'un statut donné, avec les actions possibles. */
export function AdminUsers({ status, users, run, confirm }: AdminUsersProps) {
  const [temp, setTemp] = useState<{ username: string; password: string } | null>(null);
  if (users.length === 0) return <EmptyState icon="users" title={emptyText[status]} />;

  return (
    <div className="admin-table">
      {temp && (
        <Modal
          open
          onClose={() => setTemp(null)}
          title={`Mot de passe temporaire de ${temp.username}`}
          description="Donne-le-lui de vive voix ou par un message privé. Il devra le remplacer dès sa connexion. Il ne sera plus affiché."
          footer={
            <Button variant="primary" onClick={() => setTemp(null)}>
              Terminé
            </Button>
          }
        >
          <p className="admin-temp-password selectable">{temp.password}</p>
        </Modal>
      )}
      <div className="admin-table__head">
        <span>Compte</span>
        <span>Créé le</span>
        <span>Dernière connexion</span>
        <span />
      </div>
      {users.map((u) => (
        <div key={u.id} className="admin-table__row">
          <span className="admin-user">
            <Avatar name={u.username} size={34} />
            <span className="admin-user__text">
              <span className="admin-user__name">
                {u.username} {u.isAdmin && <Badge tone="warning">Admin</Badge>}
              </span>
              <span className="faint">
                #{u.tag}
                {status === "active" && (
                  <>
                    {" · "}
                    <StatusDot status={u.online ? "online" : "offline"} size={7} /> {u.online ? "en ligne" : "hors ligne"}
                  </>
                )}
              </span>
            </span>
          </span>
          <span className="muted">{formatDate(u.createdAt)}</span>
          <span className="muted">{formatDate(u.lastLogin)}</span>
          <span className="admin-table__actions">
            {u.isAdmin ? (
              <span className="faint">Ton compte</span>
            ) : status === "pending" ? (
              <>
                <Button size="sm" variant="primary" icon="check" onClick={() => run(() => adminApi.approve(u.id), `Inscription de ${u.username} acceptée`)}>
                  Accepter
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  icon="x"
                  onClick={() =>
                    confirm({
                      title: `Refuser l'inscription de ${u.username} ?`,
                      message: "Le compte sera supprimé définitivement. La personne pourra se réinscrire si les inscriptions sont ouvertes.",
                      confirmLabel: "Refuser l'inscription",
                      danger: true,
                      onConfirm: () => run(() => adminApi.remove(u.id), `Inscription de ${u.username} refusée`),
                    })
                  }
                >
                  Refuser
                </Button>
              </>
            ) : (
              <>
                {status === "active" ? (
                  <Button
                    size="sm"
                    icon="lock"
                    onClick={() =>
                      confirm({
                        title: `Suspendre ${u.username} ?`,
                        message: "Ses sessions sont fermées immédiatement et il ne peut plus se connecter ni recevoir de contenus. Tu pourras le réactiver.",
                        confirmLabel: "Suspendre",
                        danger: true,
                        onConfirm: () => run(() => adminApi.suspend(u.id), `${u.username} est suspendu`),
                      })
                    }
                  >
                    Suspendre
                  </Button>
                ) : (
                  <Button size="sm" variant="primary" icon="check" onClick={() => run(() => adminApi.approve(u.id), `${u.username} est réactivé`)}>
                    Réactiver
                  </Button>
                )}
                <Button
                  size="sm"
                  icon="shield"
                  iconOnly
                  onClick={() =>
                    confirm({
                      title: `Réinitialiser le mot de passe de ${u.username} ?`,
                      message:
                        "À faire seulement s'il a oublié son mot de passe ET perdu son code de secours. Ses sessions sont fermées et un mot de passe temporaire est créé.",
                      confirmLabel: "Réinitialiser",
                      onConfirm: () =>
                        run(async () => {
                          const r = await adminApi.resetPassword(u.id);
                          setTemp({ username: u.username, password: r.password });
                        }, `Mot de passe de ${u.username} réinitialisé`),
                    })
                  }
                >
                  Réinitialiser le mot de passe
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  icon="trash"
                  iconOnly
                  onClick={() =>
                    confirm({
                      title: `Supprimer définitivement ${u.username} ?`,
                      message: "Son compte, ses amitiés et les groupes dont il est propriétaire seront effacés. Cette action est irréversible.",
                      confirmLabel: "Supprimer définitivement",
                      danger: true,
                      onConfirm: () => run(() => adminApi.remove(u.id), `${u.username} a été supprimé`),
                    })
                  }
                >
                  Supprimer
                </Button>
              </>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
