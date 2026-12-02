import { useState } from "react";
import { errorMessage, useSession } from "../../app/SessionState";
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import { Icon } from "../../components/ui/Icon";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../components/ui/Toast";
import { api } from "../../net/api";

const colors = ["#7c6cff", "#3dd6c6", "#f5b544", "#f2555a", "#4ea8ff", "#e46bd1"];

interface CreateGroupModalProps {
  open: boolean;
  onClose: () => void;
}

/** Création d'un groupe + invitation immédiate d'amis (ils devront accepter). */
export function CreateGroupModal({ open, onClose }: CreateGroupModalProps) {
  const notify = useToast();
  const { friends, refresh } = useSession();
  const [name, setName] = useState("");
  const [color, setColor] = useState(colors[0]);
  const [invited, setInvited] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const valid = name.trim().length >= 1;

  const close = () => {
    setName("");
    setColor(colors[0]);
    setInvited([]);
    onClose();
  };

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      const group = await api.createGroup(name.trim(), color);
      const results = await Promise.allSettled(invited.map((id) => api.invite(group.id, id)));
      const sent = results.filter((r) => r.status === "fulfilled").length;
      notify(`Groupe « ${group.name} » créé${sent ? ` · ${sent} invitation${sent > 1 ? "s" : ""} envoyée${sent > 1 ? "s" : ""}` : ""}`);
      await refresh();
      close();
    } catch (e) {
      notify(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Créer un groupe"
      description="Un groupe permet d'envoyer un contenu à plusieurs amis d'un coup."
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Annuler
          </Button>
          <Button variant="primary" icon="plus" disabled={!valid || busy} onClick={submit}>
            Créer
          </Button>
        </>
      }
    >
      <Input label="Nom du groupe" placeholder="ex. Les potes" autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      <div className="field">
        <span className="field__label">Couleur</span>
        <div className="color-picker">
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              className={`color-picker__swatch ${c === color ? "color-picker__swatch--active" : ""}`}
              style={{ background: c }}
              onClick={() => setColor(c)}
              aria-label={`Couleur ${c}`}
            />
          ))}
        </div>
      </div>
      <div className="field">
        <span className="field__label">Inviter des amis {invited.length > 0 && `(${invited.length})`}</span>
        {friends.length === 0 ? (
          <p className="field__hint">Ajoute d'abord des amis pour pouvoir les inviter.</p>
        ) : (
          <div className="pick-list">
            {friends.map((f) => {
              const on = invited.includes(f.id);
              return (
                <button
                  key={f.id}
                  type="button"
                  className={`pick-row ${on ? "pick-row--on" : ""}`}
                  onClick={() => setInvited((l) => (on ? l.filter((x) => x !== f.id) : [...l, f.id]))}
                >
                  <Avatar name={f.username} size={28} />
                  <span className="pick-row__name">{f.username}</span>
                  <span className="pick-row__box">{on && <Icon name="check" size={12} strokeWidth={3} />}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
