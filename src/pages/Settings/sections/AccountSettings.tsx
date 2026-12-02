import { useState, type FormEvent } from "react";
import { errorMessage, useSession } from "../../../app/SessionState";
import { PasswordPrompt, type PasswordRequest } from "../../../components/account/AccountDialogs";
import { Avatar } from "../../../components/ui/Avatar";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog, type ConfirmRequest } from "../../../components/ui/ConfirmDialog";
import { Input } from "../../../components/ui/Input";
import { useToast } from "../../../components/ui/Toast";
import { api, getServerUrl, setServerUrl } from "../../../net/api";
import { SettingGroup, SettingRow } from "../SettingRow";

export function AccountSettings() {
  const notify = useToast();
  const { user, connected, logout, isAdmin, hasRecoveryCode, showRecoveryCode } = useSession();
  const [server, setServer] = useState(getServerUrl());
  const [prompt, setPrompt] = useState<PasswordRequest | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  // Changement de mot de passe
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const copyTag = () => {
    navigator.clipboard
      ?.writeText(`#${user?.tag}`)
      .then(() => notify("Identifiant copié"))
      .catch(() => notify(`Ton identifiant : #${user?.tag}`, "info"));
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (password !== again) return setPwError("Les deux mots de passe ne correspondent pas");
    setBusy(true);
    try {
      await api.changePassword(current, password);
      setCurrent("");
      setPassword("");
      setAgain("");
      notify("Mot de passe changé. Tes autres appareils sont déconnectés.");
    } catch (err) {
      setPwError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="profile-card">
        <div className="profile-card__banner" />
        <div className="profile-card__body">
          <Avatar name={user?.username ?? "?"} size={72} status={connected ? "online" : "offline"} />
          <div className="profile-card__text">
            <h3>{user?.username}</h3>
            <p className="muted">
              #{user?.tag} · {connected ? "connecté au serveur" : "connexion au serveur…"}
            </p>
          </div>
          <Button icon="check" onClick={copyTag}>
            Copier mon identifiant
          </Button>
        </div>
      </div>

      <SettingGroup title="Mot de passe">
        <form className="account-password" onSubmit={changePassword}>
          <Input label="Mot de passe actuel" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <Input label="Nouveau mot de passe" type="password" autoComplete="new-password" hint="8 caractères minimum" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Input label="Confirmer" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          {pwError && <p className="account-form__error">{pwError}</p>}
          <div>
            <Button type="submit" variant="primary" disabled={busy || !current || !password || !again}>
              Changer mon mot de passe
            </Button>
          </div>
        </form>
        <SettingRow
          title="Code de secours"
          description={
            hasRecoveryCode
              ? "Il permet de choisir un nouveau mot de passe si tu l'oublies. En créer un nouveau rend l'ancien inutilisable."
              : "Tu n'as pas encore de code de secours : sans lui, un mot de passe oublié ne peut être réinitialisé que par l'administrateur."
          }
        >
          <Button
            variant={hasRecoveryCode ? "secondary" : "primary"}
            onClick={() =>
              setPrompt({
                title: hasRecoveryCode ? "Nouveau code de secours" : "Créer mon code de secours",
                message: "Confirme avec ton mot de passe. Le code s'affichera une seule fois.",
                confirmLabel: "Afficher le code",
                onConfirm: async (pw) => showRecoveryCode((await api.newRecoveryCode(pw)).recoveryCode),
              })
            }
          >
            {hasRecoveryCode ? "Nouveau code" : "Créer mon code"}
          </Button>
        </SettingRow>
      </SettingGroup>

      <SettingGroup title="Sessions">
        <SettingRow title="Se déconnecter" description="Ferme ta session sur cet ordinateur.">
          <Button size="sm" icon="logOut" onClick={logout}>
            Se déconnecter
          </Button>
        </SettingRow>
        <SettingRow title="Déconnecter tous mes appareils" description="Utile si tu t'es connecté sur un PC qui n'est pas le tien. Tu devras te reconnecter ici aussi.">
          <Button
            size="sm"
            onClick={() =>
              setConfirm({
                title: "Déconnecter tous tes appareils ?",
                message: "Toutes tes sessions sont fermées, y compris celle-ci.",
                confirmLabel: "Tout déconnecter",
                onConfirm: async () => {
                  await api.logoutAll().catch(() => {});
                  await logout();
                },
              })
            }
          >
            Tout déconnecter
          </Button>
        </SettingRow>
      </SettingGroup>

      <SettingGroup title="Supprimer mon compte">
        <SettingRow
          title="Suppression définitive"
          description={
            isAdmin
              ? "Le compte administrateur ne peut pas être supprimé depuis l'application."
              : "Ton compte, tes amitiés et les groupes dont tu es propriétaire sont effacés du serveur. Action irréversible."
          }
        >
          <Button
            size="sm"
            variant="danger"
            icon="trash"
            disabled={isAdmin}
            onClick={() =>
              setPrompt({
                title: "Supprimer définitivement ton compte ?",
                message: "Tout est effacé du serveur et ne pourra pas être récupéré. Confirme avec ton mot de passe.",
                confirmLabel: "Supprimer mon compte",
                danger: true,
                onConfirm: async (pw) => {
                  await api.deleteAccount(pw);
                  await logout();
                },
              })
            }
          >
            Supprimer
          </Button>
        </SettingRow>
      </SettingGroup>

      <SettingGroup title="Serveur">
        <div className="account-server">
          <Input label="Adresse du serveur Nova" value={server} onChange={(e) => setServer(e.target.value)} hint="Change-la seulement si tu utilises un autre serveur. Il faudra te reconnecter." />
          <Button
            disabled={server.trim() === getServerUrl()}
            onClick={() => {
              setServerUrl(server);
              logout();
            }}
          >
            Enregistrer
          </Button>
        </div>
      </SettingGroup>
      <PasswordPrompt request={prompt} onClose={() => setPrompt(null)} />
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
