import { useCallback, useEffect, useState } from "react";
import { errorMessage, useSession } from "../../app/SessionState";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog, type ConfirmRequest } from "../../components/ui/ConfirmDialog";
import { Tabs } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/Toast";
import { ApiError } from "../../net/api";
import {
  adminApi,
  hasAdminSession,
  type AdminGroupRow,
  type AdminUserRow,
  type Overview,
  type SecurityEvent,
  type ServerSettings,
} from "../../net/admin";
import { AdminLogin } from "./AdminLogin";
import { AdminGroups, AdminLogs, AdminSettings } from "./AdminSections";
import { AdminUsers } from "./AdminUsers";
import "./AdminPage.css";

type Tab = "pending" | "active" | "suspended" | "groups" | "logs" | "settings";

/** Panel d'administration (compte administrateur uniquement, réseau local uniquement). */
export function AdminPage() {
  const [unlocked, setUnlocked] = useState(hasAdminSession());
  return (
    <div className="page">
      <PageHeader
        title="Administration"
        subtitle="Validation des inscriptions, comptes, groupes et sécurité du serveur."
        actions={
          unlocked && (
            <Button
              icon="lock"
              onClick={async () => {
                await adminApi.logout();
                setUnlocked(false);
              }}
            >
              Verrouiller
            </Button>
          )
        }
      />
      <div className="page__body admin">
        {unlocked ? <AdminPanel onLocked={() => setUnlocked(false)} /> : <AdminLogin onUnlocked={() => setUnlocked(true)} />}
      </div>
    </div>
  );
}

function AdminPanel({ onLocked }: { onLocked: () => void }) {
  const notify = useToast();
  const { pendingRegistrations } = useSession();
  const [tab, setTab] = useState<Tab>("pending");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [groups, setGroups] = useState<AdminGroupRow[]>([]);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [settings, setSettings] = useState<ServerSettings | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);

  const fail = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) {
        notify("Session d'administration expirée", "info");
        onLocked();
      } else notify(errorMessage(e), "error");
    },
    [notify, onLocked],
  );

  const load = useCallback(async () => {
    try {
      const [o, u, g, l, s] = await Promise.all([adminApi.overview(), adminApi.users(), adminApi.groups(), adminApi.logs(), adminApi.settings()]);
      setOverview(o);
      setUsers(u);
      setGroups(g);
      setEvents(l);
      setSettings(s);
    } catch (e) {
      fail(e);
    }
  }, [fail]);

  // Rechargement à l'ouverture et à chaque nouvelle inscription signalée en temps réel
  useEffect(() => {
    load();
  }, [load, pendingRegistrations]);

  const run = useCallback(
    async (action: () => Promise<unknown>, message: string) => {
      try {
        await action();
        notify(message);
      } catch (e) {
        fail(e);
      }
      await load();
    },
    [notify, fail, load],
  );

  const byStatus = (s: AdminUserRow["status"]) => users.filter((u) => u.status === s);

  return (
    <>
      <div className="admin-stats">
        <Stat label="En attente" value={overview?.pending} highlight={!!overview?.pending} />
        <Stat label="Actifs" value={overview?.active} />
        <Stat label="Suspendus" value={overview?.suspended} />
        <Stat label="Groupes" value={overview?.groups} />
        <Stat label="Inscriptions" value={overview ? (overview.registrationsOpen ? "ouvertes" : "fermées") : undefined} />
      </div>

      <div className="admin-toolbar">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "pending", label: "Demandes", count: byStatus("pending").length },
            { value: "active", label: "Utilisateurs", count: byStatus("active").length },
            { value: "suspended", label: "Suspendus", count: byStatus("suspended").length },
            { value: "groups", label: "Groupes", count: groups.length },
            { value: "logs", label: "Journal de sécurité" },
            { value: "settings", label: "Paramètres" },
          ]}
        />
        <Button size="sm" variant="ghost" onClick={load}>
          Actualiser
        </Button>
      </div>

      {(tab === "pending" || tab === "active" || tab === "suspended") && (
        <AdminUsers status={tab} users={byStatus(tab)} run={run} confirm={setConfirmRequest} />
      )}
      {tab === "groups" && <AdminGroups groups={groups} run={run} confirm={setConfirmRequest} />}
      {tab === "logs" && <AdminLogs events={events} />}
      {tab === "settings" && <AdminSettings settings={settings} run={run} />}

      <ConfirmDialog request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number | string | undefined; highlight?: boolean }) {
  return (
    <div className={`admin-stat ${highlight ? "admin-stat--highlight" : ""}`}>
      <span className="admin-stat__value">{value ?? "…"}</span>
      <span className="admin-stat__label">{label}</span>
    </div>
  );
}
