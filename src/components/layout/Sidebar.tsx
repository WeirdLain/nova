import { useAppState } from "../../app/AppState";
import { useMessaging } from "../../app/MessagingState";
import { useSendState } from "../../app/SendState";
import { APP_NAME } from "../../config";
import { useSession } from "../../app/SessionState";
import type { PageId, Status } from "../../types";
import { statusLabel } from "../../utils/format";
import { Avatar } from "../ui/Avatar";
import { Icon, type IconName } from "../ui/Icon";
import { Menu } from "../ui/Menu";
import { StatusDot } from "../ui/StatusDot";
import { Logo } from "./Logo";
import "./Sidebar.css";

interface NavItem {
  id: PageId;
  label: string;
  icon: IconName;
}

const mainItems: NavItem[] = [
  { id: "home", label: "Accueil", icon: "home" },
  { id: "library", label: "Bibliothèque", icon: "library" },
  { id: "friends", label: "Amis & groupes", icon: "users" },
];

const secondaryItems: NavItem[] = [
  { id: "messages", label: "Messages", icon: "message" },
  { id: "settings", label: "Paramètres", icon: "settings" },
];

const statuses: Status[] = ["online", "idle", "dnd", "offline"];

export function Sidebar() {
  const { page, navigate } = useAppState();
  const { totalUnread: unread } = useMessaging();
  const { openComposer } = useSendState();
  const { user, connected, requests, isAdmin, pendingRegistrations, status, setStatus } = useSession();
  const pendingCount = requests.incoming.length + requests.groupInvites.length;
  // Hors connexion temps réel, on est forcément « hors ligne » pour les autres
  const shownStatus: Status = connected ? status : "offline";

  const renderItem = (item: NavItem, small = false) => (
    <button
      key={item.id}
      type="button"
      className={`nav-item ${small ? "nav-item--small" : ""} ${page === item.id ? "nav-item--active" : ""}`}
      onClick={() => navigate(item.id)}
      title={item.label}
      aria-current={page === item.id ? "page" : undefined}
    >
      <Icon name={item.icon} size={small ? 17 : 19} />
      <span className="nav-item__label">{item.label}</span>
      {item.id === "messages" && unread > 0 && <span className="nav-item__count">{unread}</span>}
      {item.id === "friends" && pendingCount > 0 && <span className="nav-item__count nav-item__count--alert">{pendingCount}</span>}
      {item.id === "admin" && pendingRegistrations > 0 && (
        <span className="nav-item__count nav-item__count--alert" title="Inscriptions à valider">
          {pendingRegistrations}
        </span>
      )}
    </button>
  );

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <Logo />
        <span className="sidebar__name">{APP_NAME}</span>
      </div>

      <button type="button" className="send-cta" onClick={() => openComposer()} title="Envoyer un contenu">
        <Icon name="zap" size={18} strokeWidth={2.2} />
        <span className="send-cta__label">Envoyer</span>
      </button>

      <nav className="sidebar__nav" aria-label="Navigation principale">
        {mainItems.map((i) => renderItem(i))}
      </nav>

      <div className="sidebar__bottom">
        <p className="sidebar__section">Plus</p>
        {secondaryItems.map((i) => renderItem(i, true))}
        {/* Visible uniquement pour le compte administrateur */}
        {isAdmin && renderItem({ id: "admin", label: "Administration", icon: "shield" }, true)}

        <Menu
          align="left"
          placement="top"
          items={statuses.map((s) => ({ label: statusLabel[s], onSelect: () => setStatus(s) }))}
          trigger={({ toggle, open }) => (
            <button type="button" className={`user-card ${open ? "user-card--open" : ""}`} onClick={toggle} title="Changer de statut">
              <Avatar name={user?.username ?? "?"} size={34} status={shownStatus} />
              <span className="user-card__text">
                <span className="user-card__name truncate">{user?.username}</span>
                <span className="user-card__status truncate" title={connected ? undefined : "Connexion au serveur en cours…"}>
                  <StatusDot status={shownStatus} size={7} />
                  {connected ? statusLabel[status] : "Hors connexion"} · #{user?.tag}
                </span>
              </span>
              <Icon name="chevronDown" size={16} className="user-card__chevron" />
            </button>
          )}
        />
      </div>
    </aside>
  );
}
