import { useState, type ComponentType } from "react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Icon, type IconName } from "../../components/ui/Icon";
import { AccountSettings } from "./sections/AccountSettings";
import { AppearanceSettings } from "./sections/AppearanceSettings";
import { AudioSettings } from "./sections/AudioSettings";
import { GeneralSettings } from "./sections/GeneralSettings";
import { NotificationSettings } from "./sections/NotificationSettings";
import { PrivacySettings } from "./sections/PrivacySettings";
import "./SettingsPage.css";

type CategoryId = "general" | "appearance" | "notifications" | "audio" | "privacy" | "account";

const categories: { id: CategoryId; label: string; icon: IconName; description: string }[] = [
  { id: "general", label: "Général", icon: "settings", description: "Langue, démarrage et comportement de l'application." },
  { id: "appearance", label: "Apparence", icon: "palette", description: "Thème, couleurs et animations." },
  { id: "notifications", label: "Notifications", icon: "bell", description: "Comment les contenus de tes amis apparaissent sur ton écran." },
  { id: "audio", label: "Audio", icon: "volume", description: "Le son des vidéos que tu reçois." },
  { id: "privacy", label: "Confidentialité", icon: "lock", description: "Qui peut s'afficher sur ton écran et ce que les autres voient." },
  { id: "account", label: "Compte", icon: "user", description: "Ton profil et tes informations de connexion." },
];

const sections: Record<CategoryId, ComponentType> = {
  general: GeneralSettings,
  appearance: AppearanceSettings,
  notifications: NotificationSettings,
  audio: AudioSettings,
  privacy: PrivacySettings,
  account: AccountSettings,
};

export function SettingsPage() {
  const [category, setCategory] = useState<CategoryId>("general");
  const current = categories.find((c) => c.id === category)!;
  const Section = sections[category];

  return (
    <div className="page">
      <PageHeader title="Paramètres" subtitle="Personnalise l'application à ta façon." />
      <div className="split settings">
        <nav className="split__list settings-nav" aria-label="Catégories de réglages">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`list-row ${c.id === category ? "list-row--active" : ""}`}
              onClick={() => setCategory(c.id)}
            >
              <Icon name={c.icon} size={18} />
              <span className="list-row__title">{c.label}</span>
            </button>
          ))}
        </nav>

        <div className="split__detail settings-content">
          <div className="settings-inner" key={category}>
            <h2 className="settings-title">{current.label}</h2>
            <p className="settings-desc">{current.description}</p>
            <Section />
          </div>
        </div>
      </div>
    </div>
  );
}
