import { useEffect, useState } from "react";
import { setPrefs, usePrefs } from "../../../app/prefs";
import { Button } from "../../../components/ui/Button";
import { Toggle } from "../../../components/ui/Toggle";
import { SettingGroup, SettingRow } from "../SettingRow";

interface Output {
  id: string;
  label: string;
}

/** Sorties audio vues par la fenêtre (les noms ne sont donnés qu'après autorisation). */
async function listOutputs(): Promise<Output[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter((d) => d.kind === "audiooutput" && d.deviceId !== "default" && d.deviceId !== "communications")
    .map((d, i) => ({ id: d.deviceId, label: d.label || `Sortie audio ${i + 1}` }));
}

/** Réglages gardés sur ce PC, appliqués aux contenus que tu reçois. */
export function AudioSettings() {
  const prefs = usePrefs();
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [namesHidden, setNamesHidden] = useState(false);

  const refresh = () =>
    listOutputs()
      .then((list) => {
        setOutputs(list);
        setNamesHidden(list.length > 0 && list.every((o) => o.label.startsWith("Sortie audio ")));
      })
      .catch(() => setOutputs([]));

  useEffect(() => {
    refresh();
    navigator.mediaDevices?.addEventListener?.("devicechange", refresh);
    return () => navigator.mediaDevices?.removeEventListener?.("devicechange", refresh);
  }, []);

  // Windows ne donne le nom des sorties qu'après une autorisation audio : le micro est
  // ouvert un instant puis refermé aussitôt, rien n'est enregistré.
  const revealNames = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      /* refusé : on garde les noms génériques */
    }
    refresh();
  };

  const missing = prefs.outputDevice !== "" && outputs.length > 0 && !outputs.some((o) => o.id === prefs.outputDevice);

  return (
    <>
      <SettingGroup title="Son des contenus reçus">
        <SettingRow
          title="Volume"
          description={`${prefs.receiveVolume} % du volume choisi par ton ami, pour les vidéos et les sons qui apparaissent sur ton écran.`}
        >
          <input
            className="range settings-range"
            type="range"
            min={0}
            max={100}
            step={5}
            value={prefs.receiveVolume}
            onChange={(e) => setPrefs({ receiveVolume: Number(e.target.value) })}
            aria-label="Volume des contenus reçus"
          />
        </SettingRow>
        <SettingRow title="Toujours couper le son" description="Les contenus apparaissent en muet, même si l'expéditeur a mis du son.">
          <Toggle checked={prefs.alwaysMute} onChange={(v) => setPrefs({ alwaysMute: v })} label="Toujours couper le son" />
        </SettingRow>
        <SettingRow title="Son d'arrivée" description="Un petit son quand un contenu apparaît sur ton écran.">
          <Toggle checked={prefs.arrivalSound} onChange={(v) => setPrefs({ arrivalSound: v })} label="Son d'arrivée" />
        </SettingRow>
      </SettingGroup>

      <SettingGroup title="Périphérique">
        <SettingRow
          title="Sortie audio"
          description={missing ? "La sortie choisie n'est plus branchée : le son passe par celle de Windows." : "Où jouer le son des contenus reçus."}
        >
          <select className="select settings-select" value={prefs.outputDevice} onChange={(e) => setPrefs({ outputDevice: e.target.value })}>
            <option value="">Par défaut (Windows)</option>
            {outputs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </SettingRow>
        {namesHidden && (
          <SettingRow
            title="Noms des sorties"
            description="Windows ne donne le nom des sorties qu'après une autorisation audio. Le micro est ouvert un instant puis refermé, rien n'est enregistré."
          >
            <Button size="sm" onClick={revealNames}>
              Afficher les noms
            </Button>
          </SettingRow>
        )}
      </SettingGroup>
    </>
  );
}
