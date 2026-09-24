import { useEffect, useState } from "react";
import "./App.css";
import { ThemeProvider } from "./components/theme-provider";
import DarkModeButton from "./components/gestiona/darkmode";
import Splash from "./components/gestiona/splash/splash";
import Register from "./components/gestiona/register";
import Login from "./components/gestiona/login";
import GestionASidebar from "./components/gestiona/sidebar/sidebar";
import { getObjectById } from "./components/gestiona/libs/idb";

function App() {
  const [encryptionKey, setEncryptionKey] = useState(null);
  const [showSplash, setShowSplash] = useState(true);
  const [hasPin, setHasPin] = useState(null);
  const [pinCheckError, setPinCheckError] = useState("");
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    const checkPin = async () => {
      try {
        const saved = await getObjectById("priv", "pin");
        setHasPin(Boolean(saved));
      } catch (error) {
        console.error("Error leyendo el PIN", error);
        setPinCheckError(
          "No se pudo acceder a los datos locales. Recarga la aplicación para volver a intentarlo.",
        );
      }
    };

    checkPin();
  }, []);

  if (showSplash) {
    return (
      <ThemeProvider defaultTheme="light" storageKey="vite-ui-theme">
        <div>
          <Splash setShowSplash={setShowSplash} />
          <DarkModeButton />
        </div>
      </ThemeProvider>
    );
  }

  const isCheckingPin = hasPin === null;

  return (
    <ThemeProvider defaultTheme="light" storageKey="vite-ui-theme">
      <div>
        {isCheckingPin ? (
          <div className="center" role="status" aria-live="polite">
            <p className="text-sm text-muted-foreground">
              Preparando GestionA…
            </p>
          </div>
        ) : pinCheckError ? (
          <div className="center">
            <p
              role="alert"
              className="max-w-sm text-center text-sm text-destructive"
            >
              {pinCheckError}
            </p>
          </div>
        ) : (
          !authed && (
            <div>
              {hasPin ? (
                <Login setAuthed={setAuthed} setDKey={setEncryptionKey} />
              ) : (
                <Register onSuccess={() => setHasPin(true)} />
              )}
            </div>
          )
        )}

        {authed && (
          <GestionASidebar
            encryptionKey={encryptionKey}
            onKeyChanged={setEncryptionKey}
            onLocalDataCleared={() => {
              setEncryptionKey(null);
              setAuthed(false);
              setHasPin(false);
            }}
            onLogout={() => {
              setEncryptionKey(null);
              setAuthed(false);
            }}
          />
        )}

        {!authed && <DarkModeButton />}
      </div>
    </ThemeProvider>
  );
}

export default App;
