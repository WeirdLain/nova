// Fenêtres liées au compte : code de secours, changement de mot de passe obligatoire,
// confirmation d'une action sensible par le mot de passe.
import { useState, type FormEvent } from "react";
import { errorMessage, useSession } from "../../app/SessionState";
import { api } from "../../net/api";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Modal } from "../ui/Modal";
import { useToast } from "../ui/Toast";
import "./AccountDialogs.css";

/** Affiche le code de secours une seule fois : il faut confirmer l'avoir noté. */
export function RecoveryCodeDialog() {
  const notify = useToast();
  const { recoveryCode, showRecoveryCode } = useSession();
  const [saved, setSaved] = useState(false);
  if (!recoveryCode) return null;

  const copy = () =>
    navigator.clipboard
      ?.writeText(recoveryCode)
      .then(() => notify("Code de secours copié"))
      .catch(() => notify("Copie impossible : recopie le code à la main", "error"));

  const done = () => {
    setSaved(false);
    showRecoveryCode(null);
  };

  return (
    <Modal
      open
      onClose={() => {}}
      closable={false}
      title="Ton code de secours"
      description="Il permet de choisir un nouveau mot de passe si tu oublies le tien. Il ne sera plus jamais affiché."
      footer={
        <Button variant="primary" disabled={!saved} onClick={done}>
          Terminé
        </Button>
      }
    >
      <div className="recovery">
        <p className="recovery__code selectable">{recoveryCode}</p>
        <Button icon="check" onClick={copy}>
          Copier
        </Button>
      </div>
      <p className="field__hint">
        Garde-le dans un endroit sûr (gestionnaire de mots de passe, papier). Personne d'autre ne doit le connaître : avec lui, on peut prendre
        ton compte.
      </p>
      <label className="recovery__confirm">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        J'ai noté mon code de secours
      </label>
    </Modal>
  );
}

/** Mot de passe temporaire donné par l'administrateur : il faut en choisir un nouveau. */
export function ForcedPasswordDialog() {
  const notify = useToast();
  const { mustChangePassword, passwordChanged, logout } = useSession();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!mustChangePassword) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) return setError("Les deux mots de passe ne correspondent pas");
    setBusy(true);
    try {
      await api.changePassword(current, password);
      passwordChanged();
      notify("Nouveau mot de passe enregistré");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => {}}
      closable={false}
      title="Choisis un nouveau mot de passe"
      description="Ton mot de passe a été réinitialisé par l'administrateur. Remplace le mot de passe temporaire avant de continuer."
      footer={
        <>
          <Button variant="ghost" disabled={busy} onClick={logout}>
            Se déconnecter
          </Button>
          <Button variant="primary" type="submit" form="forced-password" disabled={busy || !current || !password}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="forced-password" className="account-form" onSubmit={submit}>
        <Input label="Mot de passe temporaire" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <Input label="Nouveau mot de passe" type="password" autoComplete="new-password" hint="8 caractères minimum" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Input label="Confirmer" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {error && <p className="account-form__error">{error}</p>}
      </form>
    </Modal>
  );
}

export interface PasswordRequest {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  /** Reçoit le mot de passe saisi ; une erreur est affichée dans la fenêtre */
  onConfirm: (password: string) => Promise<unknown>;
}

/** Demande le mot de passe actuel avant une action sensible. */
export function PasswordPrompt({ request, onClose }: { request: PasswordRequest | null; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!request) return null;

  const close = () => {
    setPassword("");
    setError(null);
    onClose();
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await request.onConfirm(password);
      close();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={busy ? () => {} : close}
      title={request.title}
      description={request.message}
      footer={
        <>
          <Button variant="ghost" disabled={busy} onClick={close}>
            Annuler
          </Button>
          <Button variant={request.danger ? "danger" : "primary"} type="submit" form="password-prompt" disabled={busy || !password}>
            {request.confirmLabel}
          </Button>
        </>
      }
    >
      <form id="password-prompt" className="account-form" onSubmit={submit}>
        <Input label="Ton mot de passe" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="account-form__error">{error}</p>}
      </form>
    </Modal>
  );
}
