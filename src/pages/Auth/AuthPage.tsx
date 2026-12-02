import { useEffect, useState, type FormEvent } from "react";
import { errorMessage, useSession } from "../../app/SessionState";
import { Logo } from "../../components/layout/Logo";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Tabs } from "../../components/ui/Tabs";
import { APP_NAME, APP_TAGLINE } from "../../config";
import { api, getServerUrl, setServerUrl } from "../../net/api";
import "./AuthPage.css";

/** « forgot » : mot de passe oublié, avec le code de secours */
type Mode = "login" | "register" | "forgot";

/** Écran de connexion / inscription, affiché tant qu'aucune session n'est ouverte. */
export function AuthPage() {
  const { login, register, recover, startupError, retry } = useSession();
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [availability, setAvailability] = useState<"idle" | "checking" | "ok" | "taken" | "invalid">("idle");
  const [server, setServer] = useState(getServerUrl());
  // Aucune adresse fixée à la construction : il faut la saisir avant tout
  const [showServer, setShowServer] = useState(!getServerUrl());
  const [notice, setNotice] = useState<string | null>(null);

  // Vérification en direct du nom d'utilisateur pendant l'inscription
  useEffect(() => {
    if (mode !== "register" || username.trim().length < 3) {
      setAvailability("idle");
      return;
    }
    setAvailability("checking");
    const t = setTimeout(() => {
      api
        .checkUsername(username.trim())
        .then((r) => setAvailability(!r.valid ? "invalid" : r.available ? "ok" : "taken"))
        .catch(() => setAvailability("idle"));
    }, 350);
    return () => clearTimeout(t);
  }, [mode, username]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (mode !== "login" && password !== confirm) return setError("Les deux mots de passe ne correspondent pas");
    setBusy(true);
    try {
      if (mode === "login") await login(username.trim(), password);
      else if (mode === "forgot") await recover(username.trim(), code, password);
      else {
        const created = await register(username.trim(), password);
        // Compte actif : la session est ouverte, l'application s'affiche directement
        if (created.active) return;
        // Validation manuelle activée par l'administrateur
        setNotice(
          `Compte « ${created.user.username} » créé (identifiant #${created.user.tag}). Il doit maintenant être validé par l'administrateur : tu pourras te connecter dès qu'il l'aura accepté. Note ton code de secours, il ne sera plus affiché : ${created.recoveryCode}`,
        );
        setMode("login");
        setPassword("");
        setConfirm("");
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const hint =
    mode !== "register"
      ? undefined
      : availability === "checking"
        ? "Vérification…"
        : availability === "ok"
          ? "Disponible"
          : availability === "taken"
            ? "Déjà pris"
            : availability === "invalid"
              ? "3 à 20 caractères : lettres, chiffres, « _ », « . », « - »"
              : "3 à 20 caractères";

  return (
    <div className="auth">
      <form className="auth__card" onSubmit={submit}>
        <div className="auth__brand">
          <Logo size={40} />
          <div>
            <h1 className="auth__name">{APP_NAME}</h1>
            <p className="muted">{APP_TAGLINE}</p>
          </div>
        </div>

        <Tabs<Mode>
          value={mode}
          onChange={(m) => {
            setMode(m);
            setError(null);
          }}
          options={[
            { value: "login", label: "Connexion" },
            { value: "register", label: "Créer un compte" },
          ]}
        />

        <Input
          label="Nom d'utilisateur"
          icon="user"
          autoFocus
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          hint={hint}
          className={availability === "taken" || availability === "invalid" ? "auth__field--bad" : availability === "ok" ? "auth__field--ok" : ""}
        />
        {mode === "forgot" && (
          <Input
            label="Code de secours"
            icon="shield"
            placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            hint="Le code remis à la création de ton compte"
          />
        )}
        <Input
          label={mode === "forgot" ? "Nouveau mot de passe" : "Mot de passe"}
          icon="lock"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint={mode !== "login" ? "8 caractères minimum" : undefined}
        />
        {mode !== "login" && (
          <Input
            label="Confirmer le mot de passe"
            icon="lock"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        )}

        {notice && <div className="auth__notice">{notice}</div>}

        {(error || startupError) && (
          <div className="auth__error">
            <span>{error ?? startupError}</span>
            {!error && startupError && (
              <Button size="sm" type="button" onClick={retry}>
                Réessayer
              </Button>
            )}
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          disabled={busy || !username.trim() || !password || (mode === "register" && availability === "taken") || (mode === "forgot" && !code.trim())}
        >
          {busy ? "Patiente…" : mode === "login" ? "Se connecter" : mode === "forgot" ? "Changer mon mot de passe" : "Créer mon compte"}
        </Button>
        {mode !== "register" && (
          <button
            type="button"
            className="auth__server-link auth__forgot"
            onClick={() => {
              setMode(mode === "login" ? "forgot" : "login");
              setError(null);
              setPassword("");
              setConfirm("");
            }}
          >
            {mode === "login" ? "Mot de passe oublié ?" : "Retour à la connexion"}
          </button>
        )}
        {mode === "forgot" && (
          <p className="auth__note">
            Sans code de secours, demande à l'administrateur de Nova de réinitialiser ton mot de passe : il te donnera un mot de passe
            temporaire à changer dès ta connexion.
          </p>
        )}
        {mode === "register" && (
          <p className="auth__note">
            Un identifiant unique (par exemple #A7K92X) te sera attribué : tes amis l'utiliseront pour t'ajouter. Aucune adresse e-mail
            n'est demandée : un code de secours te sera donné pour récupérer ton compte si tu oublies ton mot de passe.
          </p>
        )}

        <div className="auth__server">
          {showServer ? (
            <div className="auth__server-edit">
              <Input label="Adresse du serveur" value={server} onChange={(e) => setServer(e.target.value)} />
              <Button
                size="sm"
                type="button"
                onClick={() => {
                  setServerUrl(server);
                  setShowServer(false);
                  retry();
                }}
              >
                Enregistrer
              </Button>
            </div>
          ) : (
            <button type="button" className="auth__server-link" onClick={() => setShowServer(true)}>
              Serveur : {getServerUrl() || "à indiquer"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
