// État général de l'interface : page affichée, statut affiché, conversation ouverte.
// Comptes, amis et groupes : voir SessionState. Messages : voir MessagingState.
// Pas de bibliothèque de routage : une application de bureau n'a pas d'URL à gérer.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { PageId } from "../types";

interface AppState {
  page: PageId;
  navigate: (page: PageId) => void;

  /** Conversation ouverte dans Messages (« u:12 » ou « g:3 ») */
  activeConversation: string | null;
  openConversation: (conv: string) => void;
}

const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [page, setPage] = useState<PageId>("home");
  const [activeConversation, setActiveConversation] = useState<string | null>(null);

  const openConversation = useCallback((conv: string) => {
    setActiveConversation(conv);
    setPage("messages");
  }, []);

  const value = useMemo(
    () => ({ page, navigate: setPage, activeConversation, openConversation }),
    [page, activeConversation, openConversation],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState doit être utilisé dans <AppStateProvider>");
  return ctx;
}
