import { useEffect, useState } from "react";
import { errorMessage } from "../../../app/SessionState";
import { Avatar } from "../../../components/ui/Avatar";
import { Button } from "../../../components/ui/Button";
import { useToast } from "../../../components/ui/Toast";
import { Toggle } from "../../../components/ui/Toggle";
import { api, type Privacy } from "../../../net/api";
import type { PublicUser } from "../../../net/types";
import { SettingGroup, SettingRow } from "../SettingRow";

/** Réglages enregistrés sur le serveur : ils s'appliquent sur tous tes appareils. */
export function PrivacySettings() {
  const notify = useToast();
  const [privacy, setPrivacy] = useState<Privacy | null>(null);
  const [blocked, setBlocked] = useState<PublicUser[]>([]);

  useEffect(() => {
    api.privacy().then(setPrivacy).catch((e) => notify(errorMessage(e), "error"));
    api.blocks().then(setBlocked).catch(() => {});
  }, [notify]);

  const save = async (patch: Partial<Privacy>) => {
    if (!privacy) return;
    setPrivacy({ ...privacy, ...patch });
    try {
      setPrivacy(await api.setPrivacy(patch));
    } catch (e) {
      notify(errorMessage(e), "error");
      api.privacy().then(setPrivacy).catch(() => {});
    }
  };

  const unblock = async (u: PublicUser) => {
    try {
      await api.unblock(u.id);
      setBlocked((list) => list.filter((b) => b.id !== u.id));
      notify(`${u.username} est débloqué. Pour redevenir amis, il faut une nouvelle demande.`);
    } catch (e) {
      notify(errorMessage(e), "error");
    }
  };

  if (!privacy) return <p className="muted">Chargement…</p>;

  return (
    <>
      <SettingGroup title="Mon écran">
        <SettingRow
          title="Qui peut faire apparaître des contenus chez moi"
          description={privacy.screenAccess === "nobody" ? "Pause : personne ne peut t'envoyer de contenu, l'expéditeur en est averti." : "Les autres pourront toujours t'écrire."}
        >
          <select className="select settings-select" value={privacy.screenAccess} onChange={(e) => save({ screenAccess: e.target.value as Privacy["screenAccess"] })}>
            <option value="everyone">Mes amis et mes groupes</option>
            <option value="friends">Seulement mes amis</option>
            <option value="nobody">Personne (pause)</option>
          </select>
        </SettingRow>
      </SettingGroup>

      <SettingGroup title="Contacts">
        <SettingRow title="Qui peut m'envoyer une demande d'ami" description="Limite les demandes indésirables.">
          <select className="select settings-select" value={privacy.requestAccess} onChange={(e) => save({ requestAccess: e.target.value as Privacy["requestAccess"] })}>
            <option value="everyone">Tout le monde</option>
            <option value="friends_of_friends">Amis de mes amis</option>
            <option value="nobody">Personne</option>
          </select>
        </SettingRow>
        <SettingRow
          title="Utilisateurs bloqués"
          description={
            blocked.length === 0
              ? "Aucun utilisateur bloqué. Pour bloquer quelqu'un : menu de sa carte dans Amis, ou sur sa demande d'ami."
              : "Une personne bloquée ne peut plus t'ajouter, t'inviter, t'écrire ni t'envoyer de contenu, même dans un groupe commun."
          }
        />
        {blocked.length > 0 && (
          <div className="block-list">
            {blocked.map((u) => (
              <div key={u.id} className="block-list__item">
                <Avatar name={u.username} size={32} />
                <span className="block-list__name">
                  {u.username} <span className="faint">#{u.tag}</span>
                </span>
                <Button size="sm" onClick={() => unblock(u)}>
                  Débloquer
                </Button>
              </div>
            ))}
          </div>
        )}
      </SettingGroup>

      <SettingGroup title="Visibilité">
        <SettingRow title="Afficher mon statut en ligne" description="Désactivé : tes amis te voient toujours hors ligne, sur tous tes appareils.">
          <Toggle checked={privacy.showStatus} onChange={(v) => save({ showStatus: v })} label="Afficher mon statut" />
        </SettingRow>
      </SettingGroup>
    </>
  );
}
