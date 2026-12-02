import { useEffect, useState } from "react";
import { useSession } from "../../app/SessionState";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { safetyCode } from "../../net/e2e";

/**
 * Code de sécurité : à comparer de vive voix (ou par un autre moyen) avec ton ami.
 * Identique des deux côtés = personne, pas même le serveur, n'a remplacé vos clés.
 */
export function SafetyCode({ friendId, friendName, onClose }: { friendId: number; friendName: string; onClose: () => void }) {
  const { user } = useSession();
  const [codes, setCodes] = useState<{ his: string | null; mine: string | null } | null>(null);

  useEffect(() => {
    if (!user) return;
    Promise.all([safetyCode(friendId), safetyCode(user.id)])
      .then(([his, mine]) => setCodes({ his, mine }))
      .catch(() => setCodes({ his: null, mine: null }));
  }, [friendId, user]);

  return (
    <Modal
      open
      onClose={onClose}
      title="Vérifier le chiffrement"
      description={`Compare ces codes avec ${friendName}, de vive voix ou par un autre moyen que Nova. S'ils sont identiques chez vous deux, vos messages et contenus ne peuvent être lus que par vos PC.`}
      footer={
        <Button variant="primary" onClick={onClose}>
          Fermer
        </Button>
      }
    >
      {codes === null ? (
        <p className="muted">Calcul…</p>
      ) : (
        <div className="safety">
          <p className="safety__label">Code de {friendName}</p>
          <p className="safety__code selectable">{codes.his ?? "Aucune clé : pas encore la dernière version de Nova"}</p>
          <p className="safety__label">Ton code</p>
          <p className="safety__code selectable">{codes.mine ?? "Ta clé n'est pas encore publiée (reconnexion en cours)"}</p>
          <p className="field__hint">Le code change si l'un de vous utilise Nova sur un nouveau PC : c'est normal, comparez-le à nouveau.</p>
        </div>
      )}
    </Modal>
  );
}
