import { outbox, statusLabel, useOutbox, type DeliveryStatus } from "../../net/outbox";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import "./RecentSends.css";

const tone: Record<DeliveryStatus, "ok" | "wait" | "bad"> = {
  displayed: "ok",
  received: "ok",
  sent: "wait",
  queued: "wait",
  offline: "bad",
  expired: "bad",
  failed: "bad",
  declined: "bad",
};

const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

/** Derniers envois, avec l'état réel chez chaque destinataire (envoyé, reçu, affiché…). */
export function RecentSends() {
  const entries = useOutbox().slice(0, 8);
  if (entries.length === 0) return null;
  return (
    <Card
      title="Envois récents"
      action={
        <Button size="sm" variant="ghost" onClick={() => outbox.clear()}>
          Effacer
        </Button>
      }
    >
      <ul className="recent-sends">
        {entries.map((e) => (
          <li key={e.sendId} className="recent-send">
            <span className="recent-send__time">{timeFmt.format(e.at)}</span>
            <span className="recent-send__title">{e.title}</span>
            <span className="recent-send__people">
              {e.recipients.map((r) => (
                <span key={r.id} className={`delivery delivery--${tone[r.status]}`} title={statusLabel[r.status]}>
                  {r.username} : {statusLabel[r.status]}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
