import { useState } from "react";
import { Button } from "./Button";
import { Modal } from "./Modal";

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  /** Action irréversible : bouton rouge */
  danger?: boolean;
  onConfirm: () => Promise<unknown> | void;
}

/** Fenêtre de confirmation pour les actions sensibles (refuser, suspendre, supprimer…). */
export function ConfirmDialog({ request, onClose }: { request: ConfirmRequest | null; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  if (!request) return null;
  return (
    <Modal
      open
      onClose={busy ? () => {} : onClose}
      title={request.title}
      description={request.message}
      footer={
        <>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant={request.danger ? "danger" : "primary"}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await request.onConfirm();
              } finally {
                setBusy(false);
                onClose();
              }
            }}
          >
            {request.confirmLabel}
          </Button>
        </>
      }
    />
  );
}
