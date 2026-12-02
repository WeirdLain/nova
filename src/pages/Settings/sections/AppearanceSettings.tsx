import { ACCENTS, setAppearance, useAppearance, ZOOM_MAX, ZOOM_MIN, type ThemeId } from "../../../app/appearance";
import { Icon } from "../../../components/ui/Icon";
import { Toggle } from "../../../components/ui/Toggle";
import { SettingGroup, SettingRow } from "../SettingRow";

const themes: { id: ThemeId; label: string; preview: [string, string, string] | null }[] = [
  { id: "system", label: "Système", preview: null },
  { id: "dark", label: "Sombre", preview: ["#0d0e12", "#16181e", "#1c1f27"] },
  { id: "midnight", label: "Minuit", preview: ["#05060a", "#0b0d14", "#131622"] },
  { id: "light", label: "Clair", preview: ["#f3f4f8", "#ffffff", "#e6e8ef"] },
];

export function AppearanceSettings() {
  const look = useAppearance();

  return (
    <>
      <SettingGroup title="Thème">
        <div className="theme-picker">
          {themes.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`theme-card ${t.id === look.theme ? "theme-card--active" : ""}`}
              onClick={() => setAppearance({ theme: t.id })}
              aria-pressed={t.id === look.theme}
            >
              {t.preview ? (
                <span className="theme-card__preview" style={{ background: t.preview[0] }}>
                  <span style={{ background: t.preview[1] }} />
                  <span style={{ background: t.preview[2] }} />
                </span>
              ) : (
                // Moitié claire, moitié sombre : suit le thème de Windows
                <span className="theme-card__preview" style={{ background: "linear-gradient(135deg, #f3f4f8 50%, #0d0e12 50%)" }}>
                  <span style={{ background: "#ffffff" }} />
                  <span style={{ background: "#1c1f27" }} />
                </span>
              )}
              <span className="theme-card__label">
                {t.label}
                {t.id === look.theme && <Icon name="check" size={14} />}
              </span>
            </button>
          ))}
        </div>
      </SettingGroup>

      <SettingGroup title="Couleurs">
        <SettingRow title="Couleur d'accent" description="Appliquée immédiatement à toute l'interface.">
          <div className="color-picker">
            {ACCENTS.map((c) => (
              <button
                key={c}
                type="button"
                className={`color-picker__swatch ${c === look.accent ? "color-picker__swatch--active" : ""}`}
                style={{ background: c }}
                onClick={() => setAppearance({ accent: c })}
                aria-label={`Couleur ${c}`}
              />
            ))}
          </div>
        </SettingRow>
      </SettingGroup>

      <SettingGroup title="Affichage">
        <SettingRow title="Taille de l'interface" description={`${look.zoom} %`}>
          <input
            className="range"
            type="range"
            min={ZOOM_MIN}
            max={ZOOM_MAX}
            step={5}
            value={look.zoom}
            onChange={(e) => setAppearance({ zoom: Number(e.target.value) })}
            aria-label="Taille de l'interface"
          />
        </SettingRow>
        <SettingRow title="Mode compact" description="Réduit les espacements pour afficher plus de contenu.">
          <Toggle checked={look.compact} onChange={(v) => setAppearance({ compact: v })} label="Mode compact" />
        </SettingRow>
      </SettingGroup>
    </>
  );
}
