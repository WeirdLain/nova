import { useEffect } from "react";
import { checkForUpdate, dismissUpdate, installUpdate, updatesEnabled, useUpdates } from "../../native/updates";
import { Button } from "../ui/Button";
import "./UpdateNotice.css";

/** Vérification automatique : au démarrage puis toutes les heures (Nova reste souvent ouvert). */
const CHECK_EVERY = 60 * 60 * 1000;

/** Bandeau « Nouvelle version disponible » en bas de l'écran. */
export function UpdateNotice() {
  const { update, progress, error, dismissed } = useUpdates();

  useEffect(() => {
    if (!updatesEnabled()) return;
    void checkForUpdate();
    const t = setInterval(() => void checkForUpdate(), CHECK_EVERY);
    return () => clearInterval(t);
  }, []);

  if (!update || (dismissed && progress === null)) return null;

  return (
    <div className="update-notice" role="status">
      <span>
        Nouvelle version de Nova disponible : <strong>{update.version}</strong>
        {error && <span className="update-notice__error"> · échec : {error}</span>}
      </span>
      {progress === null ? (
        <>
          <Button size="sm" variant="primary" onClick={installUpdate}>
            Installer et redémarrer
          </Button>
          <Button size="sm" variant="ghost" onClick={dismissUpdate}>
            Plus tard
          </Button>
        </>
      ) : (
        <span className="muted">Téléchargement… {progress} %</span>
      )}
    </div>
  );
}
