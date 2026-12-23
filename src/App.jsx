import { useCallback, useEffect, useState } from "react";
import { useI18n } from "./i18n/use-i18n";
import { ThemeProvider } from "./components/theme-provider";
import Splash from "./components/gestiona/splash/splash";
import Register from "./components/gestiona/register";
import Login from "./components/gestiona/login";
import AppShell from "./components/gestiona/shell/app-shell";
import { getObjectById } from "./components/gestiona/libs/idb";
import { VaultProvider } from "./components/gestiona/libs/vault-provider";

function Notice({ role, className, children }) {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <p role={role} className={`max-w-sm text-center text-sm ${className}`}>
        {children}
      </p>
    </main>
  );
}

function Session() {
  const { t } = useI18n();
  const [encryptionKey, setEncryptionKey] = useState(null);
  const [showSplash, setShowSplash] = useState(true);
  const [vault, setVault] = useState("checking");
  const hideSplash = useCallback(() => setShowSplash(false), []);
  const lock = useCallback(() => setEncryptionKey(null), []);

  useEffect(() => {
    getObjectById("priv", "pin")
      .then((saved) => setVault(saved ? "exists" : "empty"))
      .catch((error) => {
        console.error("Error leyendo el PIN", error);
        setVault("error");
      });
  }, []);

  if (showSplash) return <Splash onDone={hideSplash} />;
  if (vault === "checking")
    return (
      <Notice role="status" className="text-muted-foreground">
        {t("app.preparing")}
      </Notice>
    );
  if (vault === "error")
    return (
      <Notice role="alert" className="text-destructive">
        {t("app.storageError")}
      </Notice>
    );

  const unlock = (key) => {
    setVault("exists");
    setEncryptionKey(key);
  };
  if (!encryptionKey)
    return vault === "exists" ? (
      <Login onUnlocked={unlock} />
    ) : (
      <Register onUnlocked={unlock} />
    );

  return (
    <VaultProvider encryptionKey={encryptionKey}>
      <AppShell
        encryptionKey={encryptionKey}
        onKeyChanged={setEncryptionKey}
        onLock={lock}
        onLocalDataCleared={() => {
          setVault("empty");
          setEncryptionKey(null);
        }}
      />
    </VaultProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="vite-ui-theme">
      <Session />
    </ThemeProvider>
  );
}
