import { useEffect, useRef, useState } from "react";
import { useAppState } from "../../app/AppState";
import { MAX_MESSAGE_CHARS, useMessaging } from "../../app/MessagingState";
import { useSession } from "../../app/SessionState";
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog, type ConfirmRequest } from "../../components/ui/ConfirmDialog";
import { Composer } from "./Composer";
import type { ConversationInfo } from "./conversationInfo";
import { MessageList } from "./MessageList";
import { SafetyCode } from "./SafetyCode";

export function ChatView({ info }: { info: ConversationInfo }) {
  const { navigate } = useAppState();
  const { connected } = useSession();
  const { byConversation, send, clearConversation } = useMessaging();
  const messages = byConversation(info.conv);
  const scrollRef = useRef<HTMLDivElement>(null);
  const firstScroll = useRef(true);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [verify, setVerify] = useState(false);
  // Honnêteté : on n'affiche « chiffré » que si le dernier message l'était vraiment
  const lastPlain = [...messages].reverse().find((m) => m.e2e !== undefined)?.e2e === false;

  // Défile jusqu'au dernier message : instantané à l'ouverture, en douceur ensuite
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: firstScroll.current ? "auto" : "smooth" });
    firstScroll.current = false;
  }, [messages.length]);

  const notice = !connected
    ? "Hors connexion : tes messages partiront dès le retour de la connexion."
    : info.kind === "direct" && info.status === "offline"
      ? `${info.name} est hors ligne : il recevra tes messages à sa reconnexion (7 jours maximum).`
      : null;

  return (
    <div className="chat">
      <header className="chat__header">
        <Avatar name={info.name} size={36} status={info.status} color={info.color} square={info.kind === "group"} />
        <div className="chat__title">
          <h2 className="chat__name truncate">{info.name}</h2>
          <p className="chat__subtitle truncate">{info.subtitle}</p>
          <p className="chat__e2e">
            {lastPlain ? "Dernier message non chiffré (un participant n'a pas la dernière version)" : "Chiffré de bout en bout"}
            {info.kind === "direct" && (
              <>
                {" · "}
                <button type="button" onClick={() => setVerify(true)}>
                  Vérifier
                </button>
              </>
            )}
          </p>
        </div>
        <div className="chat__actions">
          {info.kind === "group" && (
            <Button variant="ghost" icon="users" iconOnly onClick={() => navigate("friends")}>
              Voir les groupes
            </Button>
          )}
          <Button
            variant="ghost"
            icon="trash"
            iconOnly
            disabled={messages.length === 0}
            onClick={() =>
              setConfirm({
                title: `Effacer la conversation avec ${info.name} ?`,
                message: "Les messages sont effacés de ce PC uniquement. Ils restent chez les autres participants. Action irréversible.",
                confirmLabel: "Effacer de ce PC",
                danger: true,
                onConfirm: () => clearConversation(info.conv),
              })
            }
          >
            Effacer la conversation de ce PC
          </Button>
        </div>
      </header>

      <div className="chat__scroll" ref={scrollRef}>
        <MessageList info={info} messages={messages} />
      </div>

      {notice && <p className="chat__notice">{notice}</p>}
      {info.reachable ? (
        <Composer
          placeholder={`Envoyer un message ${info.kind === "group" ? "dans" : "à"} ${info.name}`}
          maxLength={MAX_MESSAGE_CHARS}
          onSend={(text) => send(info.conv, text)}
        />
      ) : (
        <p className="chat__notice">Vous n'êtes plus amis (ou tu as quitté ce groupe) : l'historique reste sur ce PC.</p>
      )}
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
      {verify && <SafetyCode friendId={Number(info.conv.slice(2))} friendName={info.name} onClose={() => setVerify(false)} />}
    </div>
  );
}
