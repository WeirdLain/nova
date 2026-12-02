// Onglets Groupes, Journal et Paramètres du panel d'administration.
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import type { ConfirmRequest } from "../../components/ui/ConfirmDialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { Toggle } from "../../components/ui/Toggle";
import { adminApi, type AdminGroupRow, type SecurityEvent, type ServerSettings } from "../../net/admin";
import { eventLabel, eventLevel, formatDate } from "./format";

export function AdminGroups({
  groups,
  run,
  confirm,
}: {
  groups: AdminGroupRow[];
  run: (action: () => Promise<unknown>, message: string) => Promise<void>;
  confirm: (r: ConfirmRequest) => void;
}) {
  if (groups.length === 0) return <EmptyState icon="group" title="Aucun groupe" />;
  return (
    <div className="admin-table">
      <div className="admin-table__head">
        <span>Groupe</span>
        <span>Propriétaire</span>
        <span>Créé le</span>
        <span />
      </div>
      {groups.map((g) => (
        <div key={g.id} className="admin-table__row">
          <span className="admin-user">
            <Avatar name={g.name} size={34} color={g.color} square />
            <span className="admin-user__text">
              <span className="admin-user__name">{g.name}</span>
              <span className="faint">
                {g.members} membre{g.members > 1 ? "s" : ""}
              </span>
            </span>
          </span>
          <span className="muted">{g.owner ?? "—"}</span>
          <span className="muted">{formatDate(g.createdAt)}</span>
          <span className="admin-table__actions">
            <Button
              size="sm"
              variant="danger"
              icon="trash"
              onClick={() =>
                confirm({
                  title: `Supprimer le groupe « ${g.name} » ?`,
                  message: "Le groupe disparaît pour tous ses membres. Leurs comptes et leurs amitiés ne sont pas touchés. Action irréversible.",
                  confirmLabel: "Supprimer le groupe",
                  danger: true,
                  onConfirm: () => run(() => adminApi.removeGroup(g.id), `Groupe « ${g.name} » supprimé`),
                })
              }
            >
              Supprimer
            </Button>
          </span>
        </div>
      ))}
    </div>
  );
}

export function AdminLogs({ events }: { events: SecurityEvent[] }) {
  if (events.length === 0) return <EmptyState icon="shield" title="Journal vide" />;
  return (
    <div className="admin-log">
      {events.map((e, i) => (
        <div key={i} className={`admin-log__row admin-log__row--${eventLevel(e.kind)}`}>
          <span className="admin-log__time">{formatDate(e.at)}</span>
          <span className="admin-log__kind">{eventLabel[e.kind] ?? e.kind}</span>
          <span className="admin-log__user">{e.username ?? "—"}</span>
          <span className="admin-log__ip">{e.ip ?? ""}</span>
          <span className="admin-log__detail selectable">{e.detail}</span>
        </div>
      ))}
    </div>
  );
}

export function AdminSettings({
  settings,
  run,
}: {
  settings: ServerSettings | null;
  run: (action: () => Promise<unknown>, message: string) => Promise<void>;
}) {
  if (!settings) return null;
  const rows: [string, string][] = [
    ["Taille maximale d'un média", `${settings.maxMediaMb} Mo`],
    ["Taille maximale d'un son MP3", `${settings.maxAudioMb} Mo`],
    ["Envois traités en même temps", String(settings.maxConcurrentSends)],
    ["Envois par minute et par utilisateur", String(settings.sendsPerMinute)],
    ["Sauvegardes quotidiennes conservées", String(settings.backupsKept)],
    ["Conservation du journal de sécurité", `${settings.logRetentionDays} jours`],
    ["Médias gardés pour les amis hors ligne", `${settings.queueHours} h maximum`],
    ["Taille de cette file d'attente", `${settings.queueMaxMb} Mo au total, ${settings.queueUserMb} Mo par expéditeur`],
    ["Occupation actuelle", `${settings.queueUsage.items} média(s), ${(settings.queueUsage.bytes / 1024 / 1024).toFixed(1)} Mo`],
  ];
  return (
    <div className="admin-settings">
      <div className="setting-line">
        <div>
          <p className="setting-line__title">Inscriptions ouvertes</p>
          <p className="setting-line__desc">Fermées : plus personne ne peut créer de compte (les comptes existants ne sont pas touchés).</p>
        </div>
        <Toggle
          checked={settings.registrationsOpen}
          label="Inscriptions ouvertes"
          onChange={(open) => run(() => adminApi.updateSettings({ registrationsOpen: open }), open ? "Inscriptions ouvertes" : "Inscriptions fermées")}
        />
      </div>
      <div className="setting-line">
        <div>
          <p className="setting-line__title">Valider chaque nouveau compte</p>
          <p className="setting-line__desc">
            Désactivé : un compte est utilisable dès sa création (3 par adresse et 30 au total par jour au maximum).
          </p>
        </div>
        <Toggle
          checked={!settings.autoApprove}
          label="Valider chaque nouveau compte"
          onChange={(manual) =>
            run(() => adminApi.updateSettings({ autoApprove: !manual }), manual ? "Validation manuelle activée" : "Comptes actifs dès l'inscription")
          }
        />
      </div>
      {rows.map(([label, value]) => (
        <div key={label} className="setting-line">
          <p className="setting-line__title">{label}</p>
          <span className="muted">{value}</span>
        </div>
      ))}
      <p className="field__hint admin-settings__hint">
        Ces limites se règlent dans la configuration du serveur (variables NOVA_…), pour éviter qu'une session
        d'administration volée puisse les modifier.
      </p>
    </div>
  );
}
