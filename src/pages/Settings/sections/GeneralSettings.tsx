import { useEffect, useState } from "react";
import { Button } from "../../../components/ui/Button";
import { Toggle } from "../../../components/ui/Toggle";
import { useToast } from "../../../components/ui/Toast";
import { getAutostart, setAutostart as applyAutostart } from "../../../native/autostart";
import { checkForUpdate, installUpdate, updatesEnabled, useUpdates } from "../../../native/updates";
import { nativeAvailable } from "../../../native/popups";
import { Modal } from "../../../components/ui/Modal";
import { ReleaseList } from "../../../components/layout/PatchNotes";
import { changelog } from "../../../data/changelog";
import { getVersion } from "@tauri-apps/api/app";
import { SettingGroup, SettingRow } from "../SettingRow";

export function GeneralSettings() {
  const notify = useToast();
  const [autostart, setAutostart] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [version, setVersion] = useState<string | null>(null);
  const updates = useUpdates();
  const [upToDate, setUpToDate] = useState(false);

  // État réel lu dans Windows (et non une valeur par défaut)
  useEffect(() => {
    getAutostart().then(setAutostart).catch(() => {});
    getVersion().then(setVersion).catch(() => {});
  }, []);

  const toggleAutostart = async (on: boolean) => {
    try {
      await applyAutostart(on);
      setAutostart(await getAutostart());
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    }
  };

  const verify = async () => {
    setUpToDate(false);
    const found = await checkForUpdate();
    setUpToDate(!found);
  };

  const updateText = !nativeAvailable()
    ? "Disponible uniquement dans l'application Windows."
    : updates.progress !== null
      ? `Téléchargement de la version ${updates.update?.version}… ${updates.progress} %`
      : updates.update
        ? `La version ${updates.update.version} est disponible. Nova redémarre tout seul après l'installation.`
        : updates.error
          ? `Vérification impossible : ${updates.error}`
          : upToDate
            ? "Nova est à jour."
            : "Nova vérifie aussi tout seul, toutes les heures.";

  return (
    <>
      <SettingGroup title="Application">
        {updatesEnabled() && (
        <SettingRow title="Mises à jour" description={updateText}>
          {updates.update ? (
            <Button variant="primary" disabled={updates.progress !== null} onClick={installUpdate}>
              Installer et redémarrer
            </Button>
          ) : (
            <Button disabled={!nativeAvailable() || updates.checking} onClick={verify}>
              {updates.checking ? "Vérification…" : "Vérifier les mises à jour"}
            </Button>
          )}
        </SettingRow>
        )}
        <SettingRow
          title="Lancer au démarrage de Windows"
          description="Nova démarre caché, près de l'horloge, pour recevoir les contenus de tes amis même sans l'ouvrir."
        >
          <Toggle checked={autostart} onChange={toggleAutostart} label="Lancer au démarrage de Windows" />
        </SettingRow>
        <SettingRow
          title="Fermer la fenêtre"
          description="La croix cache Nova près de l'horloge : tu restes joignable. Pour l'arrêter vraiment : clic droit sur son icône, puis « Quitter Nova »."
        >
          <span className="muted">Toujours actif</span>
        </SettingRow>
        <SettingRow title="Notes de version" description={`Version installée : ${version ?? changelog[0].version}. Ce qui a changé à chaque mise à jour.`}>
          <Button onClick={() => setNotesOpen(true)}>Voir les nouveautés</Button>
        </SettingRow>
      </SettingGroup>

      <Modal
        open={notesOpen}
        size="lg"
        onClose={() => setNotesOpen(false)}
        title="Notes de version"
        footer={
          <Button variant="primary" onClick={() => setNotesOpen(false)}>
            Fermer
          </Button>
        }
      >
        <ReleaseList releases={changelog} />
      </Modal>
    </>
  );
}
