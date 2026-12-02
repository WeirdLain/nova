import { useRef, useState } from "react";
import { Button } from "../../components/ui/Button";

interface ComposerProps {
  placeholder: string;
  maxLength: number;
  onSend: (text: string) => void;
}

const MAX_HEIGHT = 160;

/** Zone de saisie : Entrée envoie, Maj+Entrée ajoute une ligne. */
export function Composer({ placeholder, maxLength, onSend }: ComposerProps) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  const resize = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  };

  const send = () => {
    const value = text.trim();
    if (!value) return;
    onSend(value);
    setText("");
    requestAnimationFrame(() => {
      if (ref.current) ref.current.style.height = "auto";
    });
  };

  const near = text.length > maxLength - 200;

  return (
    <div className="composer">
      <div className="composer__box">
        <textarea
          ref={ref}
          className="composer__input"
          rows={1}
          maxLength={maxLength}
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            resize();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <Button variant="primary" size="sm" icon="send" iconOnly disabled={!text.trim()} onClick={send}>
          Envoyer
        </Button>
      </div>
      <p className="composer__hint">
        <kbd>Entrée</kbd> pour envoyer · <kbd>Maj</kbd> + <kbd>Entrée</kbd> pour aller à la ligne
        {near && ` · ${text.length} / ${maxLength}`}
      </p>
    </div>
  );
}
