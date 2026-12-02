import { useEffect, type ComponentType } from "react";
import { AppStateProvider, useAppState } from "./app/AppState";
import { MessagingProvider } from "./app/MessagingState";
import { SendStateProvider } from "./app/SendState";
import { SessionProvider, useSession } from "./app/SessionState";
import { Sidebar } from "./components/layout/Sidebar";
import { PatchNotesOnUpdate } from "./components/layout/PatchNotes";
import { UpdateNotice } from "./components/layout/UpdateNotice";
import { SelectionBar } from "./components/send/SelectionBar";
import { SendStudio } from "./components/send/SendStudio";
import { ForcedPasswordDialog, RecoveryCodeDialog } from "./components/account/AccountDialogs";
import { ToastProvider } from "./components/ui/Toast";
import { initAutostartOnce } from "./native/autostart";
import { AdminPage } from "./pages/Admin/AdminPage";
import { AuthPage } from "./pages/Auth/AuthPage";
import { FriendsPage } from "./pages/Friends/FriendsPage";
import { HomePage } from "./pages/Home/HomePage";
import { LibraryPage } from "./pages/Library/LibraryPage";
import { MessagesPage } from "./pages/Messages/MessagesPage";
import { SettingsPage } from "./pages/Settings/SettingsPage";
import type { PageId } from "./types";
import "./App.css";

const pages: Record<PageId, ComponentType> = {
  home: HomePage,
  library: LibraryPage,
  friends: FriendsPage,
  messages: MessagesPage,
  settings: SettingsPage,
  admin: AdminPage,
};

/** Mise en page principale : barre latérale fixe + zone de contenu qui change selon la page. */
function Shell() {
  const { page } = useAppState();
  const Page = pages[page];
  return (
    <div className="app">
      <Sidebar />
      <main className="app__main">
        {/* La clé force une nouvelle animation d'entrée à chaque changement de page */}
        <Page key={page} />
        {page !== "messages" && page !== "settings" && page !== "admin" && <SelectionBar />}
      </main>
      <SendStudio />
    </div>
  );
}

/** Affiche l'écran de connexion tant qu'aucune session n'est ouverte. */
function Gate() {
  const { phase } = useSession();
  if (phase === "loading") return <div className="app app--loading" aria-busy="true" />;
  if (phase === "signed-out") return <AuthPage />;
  return (
    <AppStateProvider>
      <MessagingProvider>
        <SendStateProvider>
          <Shell />
          <ForcedPasswordDialog />
          <RecoveryCodeDialog />
        </SendStateProvider>
      </MessagingProvider>
    </AppStateProvider>
  );
}

function App() {
  useEffect(() => {
    initAutostartOnce();
  }, []);
  return (
    <ToastProvider>
      <SessionProvider>
        <Gate />
      </SessionProvider>
      <UpdateNotice />
      <PatchNotesOnUpdate />
    </ToastProvider>
  );
}

export default App;
