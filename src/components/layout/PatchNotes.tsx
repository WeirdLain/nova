import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { changelog, type Release } from "../../data/changelog";
import { nativeAvailable } from "../../native/popups";
import { getToken } from "../../net/api";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import "./PatchNotes.css";

/** Dernière version dont l'utilisateur a vu les nouveautés. */
const SEEN_KEY = "nova.version-vue";

const dateFmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });

/** Liste des nouveautés d'une ou plusieurs versions. */
export function ReleaseList({ releases }: { releases: Release[] }) {
  return (
    <div className="patch-notes">
      {releases.map((r) => (
        <section key={r.version} className="patch-notes__release">
          <header className="patch-notes__head">
            <h3>Version {r.version}</h3>
            <span className="faint">{dateFmt.format(new Date(r.date))}</span>
          </header>
          <p className="patch-notes__title">{r.title}</p>
          <ul>
            {r.changes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          {r.fixes && r.fixes.length > 0 && (
            <>
              <p className="patch-notes__sub">Corrections</p>
              <ul>
                {r.fixes.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      ))}
    </div>
  );
}

function compare(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/**
 * Après une mise à jour, affiche une seule fois les nouveautés de toutes les versions
 * installées depuis la dernière ouverture. Rien au tout premier lancement.
 */
export function PatchNotesOnUpdate() {
  const [releases, setReleases] = useState<Release[]>([]);

  useEffect(() => {
    if (!nativeAvailable()) return;
    getVersion()
      .then((current) => {
        let seen: string | null = null;
        try {
          seen = localStorage.getItem(SEEN_KEY);
          localStorage.setItem(SEEN_KEY, current);
        } catch {
          return;
        }
        // Mise à jour depuis une version qui ne retenait pas encore ce réglage (≤ 0.2.1) :
        // l'utilisateur avait déjà une session, on lui montre les nouveautés de cette version.
        if (!seen && getToken()) seen = changelog.find((r) => compare(r.version, current) < 0)?.version ?? null;
        // Tout premier lancement après installation : rien à afficher
        if (!seen || compare(current, seen) <= 0) return;
        setReleases(changelog.filter((r) => compare(r.version, seen!) > 0 && compare(r.version, current) <= 0));
      })
      .catch(() => {});
  }, []);

  if (releases.length === 0) return null;
  const close = () => setReleases([]);
  return (
    <Modal
      open
      size="lg"
      onClose={close}
      title="Nouveautés de Nova"
      description="Nova vient d'être mis à jour."
      footer={
        <Button variant="primary" onClick={close}>
          Compris
        </Button>
      }
    >
      <ReleaseList releases={releases} />
    </Modal>
  );
}
