import { useEffect, useState } from "react";
import { setPrefs, usePrefs } from "../../../app/prefs";
import { PositionPicker } from "../../../components/send/PositionPicker";
import { Toggle } from "../../../components/ui/Toggle";
import { getPreferredMonitor, listMonitors, setPreferredMonitor, type MonitorInfo } from "../../../native/popups";
import { SettingGroup, SettingRow } from "../SettingRow";

/** Réglages de réception, tous réellement appliqués (gardés sur ce PC). */
export function NotificationSettings() {
  const prefs = usePrefs();
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [monitor, setMonitor] = useState<string>(() => String(getPreferredMonitor() ?? ""));

  // Écrans réellement branchés, fournis par Rust
  useEffect(() => {
    listMonitors().then(setMonitors).catch(() => setMonitors([]));
  }, []);

  return (
    <>
      <SettingGroup title="Contenus reçus">
        <SettingRow
          title="Afficher les contenus sur mon écran"
          description="Désactivé : les GIF, images et vidéos de tes amis ne s'affichent pas."
        >
          <Toggle checked={prefs.showOnScreen} onChange={(v) => setPrefs({ showOnScreen: v })} label="Afficher les contenus reçus" />
        </SettingRow>
        <SettingRow title="Écran d'affichage" description="Sur quel écran les contenus apparaissent (utile avec plusieurs écrans).">
          <select
            className="select settings-select"
            value={monitor}
            onChange={(e) => {
              setMonitor(e.target.value);
              setPreferredMonitor(e.target.value === "" ? undefined : Number(e.target.value));
            }}
          >
            <option value="">Écran principal</option>
            {monitors.map((m) => (
              <option key={m.index} value={m.index}>
                {`Écran ${m.index + 1} — ${m.width}×${m.height}${m.primary ? " (principal)" : ""}`}
              </option>
            ))}
          </select>
        </SettingRow>
        <SettingRow title="Taille maximale" description="Taille des contenus qui apparaissent chez toi.">
          <select className="select settings-select" value={prefs.size} onChange={(e) => setPrefs({ size: e.target.value as typeof prefs.size })}>
            <option value="small">Petite</option>
            <option value="medium">Moyenne</option>
            <option value="large">Grande</option>
          </select>
        </SettingRow>
        <SettingRow title="Imposer ma position" description="Ignorer la position choisie par l'expéditeur.">
          <Toggle checked={prefs.forcePosition} onChange={(v) => setPrefs({ forcePosition: v })} label="Imposer ma position" />
        </SettingRow>
        {prefs.forcePosition && (
          <div className="settings-position">
            <PositionPicker
              value={prefs.position}
              onChange={(position) => setPrefs({ position })}
              spot={prefs.spot}
              onSpotChange={(spot) => setPrefs({ spot })}
            />
          </div>
        )}
      </SettingGroup>

      <SettingGroup title="Notifications Windows">
        <SettingRow title="Nouveaux messages" description="Quand Nova est caché près de l'horloge ou derrière une autre fenêtre.">
          <Toggle checked={prefs.notifyMessages} onChange={(v) => setPrefs({ notifyMessages: v })} label="Nouveaux messages" />
        </SettingRow>
        <SettingRow title="Demandes d'ami et invitations" description="Quand quelqu'un veut t'ajouter ou t'inviter dans un groupe.">
          <Toggle checked={prefs.notifyRequests} onChange={(v) => setPrefs({ notifyRequests: v })} label="Demandes d'ami" />
        </SettingRow>
        <SettingRow title="Contenus reçus" description="En plus de la fenêtre flottante (quand Nova est caché).">
          <Toggle checked={prefs.notifyMedia} onChange={(v) => setPrefs({ notifyMedia: v })} label="Contenus reçus" />
        </SettingRow>
        <p className="field__hint">En statut « Ne pas déranger », aucune notification ni fenêtre flottante.</p>
      </SettingGroup>
    </>
  );
}
