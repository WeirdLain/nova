import React from "react";
import ReactDOM from "react-dom/client";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
// Styles globaux chargés en premier : les styles des composants peuvent ensuite les préciser.
import "./styles/tokens.css";
import "./styles/global.css";

// Une même page sert deux usages : la fenêtre principale et les fenêtres flottantes
// (créées par Rust avec un nom commençant par « popup- »).
const isPopup = isTauri() && getCurrentWebviewWindow().label.startsWith("popup-");

async function start() {
  const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);
  if (isPopup) {
    const { PopupApp } = await import("./popup/PopupApp");
    root.render(<PopupApp />);
  } else {
    const { initAppearance } = await import("./app/appearance");
    initAppearance();
    await import("./styles/page.css");
    const { default: App } = await import("./App");
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  }
}

start();
