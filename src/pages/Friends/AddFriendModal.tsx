import { useState } from "react";
import { errorMessage, useSession } from "../../app/SessionState";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../components/ui/Toast";
import { api } from "../../net/api";

interface AddFriendModalProps {
  open: boolean;
  onClose: () => void;
}

/** Ajout d'un ami par son identifiant unique (#A7K92X). */
export function AddFriendModal({ open, onClose }: AddFriendModalProps) {
  const notify = useToast();
  const { refresh } = useSession();
  const [tag, setTag] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const clean = tag.trim().replace(/^#/, "").toUpperCase();
  const valid = /^[A-Z0-9]{6}$/.test(clean);

  const close = () => {
    setTag("");
    setError(null);
    onClose();
  };

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.addFriend(clean);
      notify(r.status === "friends" ? `${r.user.username} et toi êtes maintenant amis` : `Demande envoyée à ${r.user.username}`);
      await refresh();
      close();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Ajouter un ami"
      description="Saisis l'identifiant de ton ami. Il le trouve dans Amis & groupes."
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Annuler
          </Button>
          <Button variant="primary" icon="userPlus" disabled={!valid || busy} onClick={submit}>
            Envoyer la demande
          </Button>
        </>
      }
    >
      <Input
        label="Identifiant"
        placeholder="#A7K92X"
        autoFocus
        maxLength={7}
        value={tag}
        onChange={(e) => setTag(e.target.value.toUpperCase())}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        hint={error ?? "6 caractères, lettres et chiffres"}
        className={error ? "auth__field--bad" : ""}
      />
    </Modal>
  );
}
