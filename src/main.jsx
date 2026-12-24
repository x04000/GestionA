import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { loadInitialLanguage } from "./i18n/core";
import { I18nProvider } from "./i18n/i18n-provider";

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  window.gestionaInstallPrompt = event;
  window.dispatchEvent(new Event("gestiona-install-prompt-ready"));
});

loadInitialLanguage().then((initial) => {
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <I18nProvider initial={initial}>
        <App />
      </I18nProvider>
    </StrictMode>,
  );
});

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      await navigator.serviceWorker.register(
        `${import.meta.env.BASE_URL}sw.js`,
      );
      const { active } = await navigator.serviceWorker.ready;
      // The first visit loads its language file before the worker controls the page.
      active.postMessage({
        type: "cache-assets",
        urls: performance
          .getEntriesByType("resource")
          .map((entry) => entry.name)
          .filter((url) =>
            url.startsWith(new URL("assets/", location.href).href),
          ),
      });
    } catch (error) {
      console.error("No se pudo activar el modo offline", error);
    }
  });
}
