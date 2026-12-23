import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "@fontsource/gowun-batang/400.css";
import "@fontsource/gowun-dodum/400.css";
import "@fontsource/nanum-pen-script/400.css";
import "./styles/global.css";
import App from "./App";
import { isWeb, markWeb } from "./lib/env";
import { revealWhenFontsReady } from "./lib/fonts";
import { pickBackend } from "./lib/sdk-storage";
import { initStorage, localBackend, syncAcrossTabs } from "./lib/storage";

async function boot() {
  markWeb();
  try {
    await initStorage(await pickBackend());
  } catch {
    await initStorage(localBackend).catch(() => undefined);
  }
  if (isWeb()) {
    syncAcrossTabs();
    void revealWhenFontsReady();
  }
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <HashRouter>
        <App />
      </HashRouter>
    </StrictMode>,
  );
}

void boot();
