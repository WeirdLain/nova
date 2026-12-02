import { useState, type FormEvent } from "react";
import { errorMessage, useSession } from "../../app/SessionState";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { adminApi, getAdminUrl, setAdminUrl } from "../../net/admin";

/** Ouverture de l'administration : mot de passe + code de double authentification. */
export function AdminLogin({ onUnlocked }: { onUnlocked: () => void }) {
  const { user } = useSession();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [url, setUrl] = useState(getAdminUrl());
  const [editUrl, setEditUrl] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await adminApi.login(user?.username ?? "", password, code.trim());
      onUnlocked();
    } catch (err) {
      setError(errorMessage(err));
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="admin-login" onSubmit={submit}>
      <h2>Ouvrir l'administration</h2>
      <p className="muted">
        Accessible uniquement depuis ton réseau local. Saisis ton mot de passe et le code à 6 chiffres de ton application
        d'authentification.
      </p>
      <Input label="Mot de passe" type="password" icon="lock" autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <Input
        label="Code de double authentification"
        inputMode="numeric"
        maxLength={6}
        placeholder="123456"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
      />
      {error && <div className="auth__error">{error}</div>}
      <Button type="submit" variant="primary" icon="shield" disabled={busy || !password || code.length !== 6}>
        {busy ? "Vérification…" : "Ouvrir"}
      </Button>
      <div className="admin-login__url">
        {editUrl ? (
          <>
            <Input label="Adresse d'administration (réseau local)" value={url} onChange={(e) => setUrl(e.target.value)} />
            <Button
              size="sm"
              type="button"
              onClick={() => {
                setAdminUrl(url);
                setUrl(getAdminUrl());
                setEditUrl(false);
              }}
            >
              Enregistrer
            </Button>
          </>
        ) : (
          <button type="button" className="auth__server-link" onClick={() => setEditUrl(true)}>
            Administration : {getAdminUrl()}
          </button>
        )}
      </div>
    </form>
  );
}
