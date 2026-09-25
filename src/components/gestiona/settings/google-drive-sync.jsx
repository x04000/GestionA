import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Cloud,
  CloudOff,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import {
  createEncryptedBackup,
  deleteAllLocalData,
  deleteEncryptedObject,
  getEncryptedObjects,
  importEncryptedBackup,
  mergeDriveBackup,
  saveEncryptedObject,
} from "../libs/idb";

const GOOGLE_SCRIPT = "https://accounts.google.com/gsi/client";
const DRIVE_SCOPE =
  "openid email profile https://www.googleapis.com/auth/drive.appdata";
const DRIVE_FILENAME = "gestiona-vault.json";
const CONNECTED_KEY = "gestiona-drive-sync-enabled";
const PENDING_KEY = "gestiona-drive-sync-pending";
const LAST_SYNC_KEY = "gestiona-drive-last-sync";
const CLIENT_ID_RECORD_ID = "setting:google-drive-client-id";

function loadGoogleIdentity() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const existing = document.querySelector(`script[src="${GOOGLE_SCRIPT}"]`);
    if (existing) {
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", reject, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = GOOGLE_SCRIPT;
    script.async = true;
    script.defer = true;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

async function driveRequest(token, url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  if (response.status === 401) {
    const error = new Error(
      "La autorización de Google ha caducado. Vuelve a conectar Drive.",
    );
    error.status = 401;
    throw error;
  }
  if (!response.ok) {
    let message = "No se pudo acceder a Google Drive.";
    try {
      message = (await response.json()).error?.message || message;
    } catch {
      /* respuesta sin JSON */
    }
    throw new Error(message);
  }
  return response;
}

async function findDriveFile(token) {
  const query = encodeURIComponent(`name = '${DRIVE_FILENAME}'`);
  const response = await driveRequest(
    token,
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)`,
  );
  const data = await response.json();
  return data.files?.[0] ?? null;
}

async function downloadDriveFile(token, fileId) {
  const response = await driveRequest(
    token,
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
  );
  return response.text();
}

async function uploadDriveFile(token, file, contents) {
  if (file?.id) {
    await driveRequest(
      token,
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(file.id)}?uploadType=media`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: contents,
      },
    );
    return;
  }
  const boundary = `gestiona_${crypto.randomUUID()}`;
  const metadata = JSON.stringify({
    name: DRIVE_FILENAME,
    parents: ["appDataFolder"],
    mimeType: "application/json",
  });
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${contents}\r\n--${boundary}--`;
  await driveRequest(
    token,
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name",
    {
      method: "POST",
      headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
      body,
    },
  );
}

async function deleteDriveFile(token, fileId) {
  await driveRequest(
    token,
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    { method: "DELETE" },
  );
}

async function getGoogleProfile(accessToken) {
  const response = await fetch(
    "https://openidconnect.googleapis.com/v1/userinfo",
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!response.ok) throw new Error("No se pudo leer el perfil de Google.");
  const { name, email, picture } = await response.json();
  return { name, email, picture };
}

export default function GoogleDriveSync({
  encryptionKey,
  onKeyChanged,
  onLocalDataCleared,
  onDriveStatusChange,
  onDriveActionsChange,
  onClientIdMissing,
  active,
}) {
  const [gisReady, setGisReady] = useState(
    Boolean(window.google?.accounts?.oauth2),
  );
  const [clientId, setClientId] = useState("");
  const [clientIdDraft, setClientIdDraft] = useState("");
  const [editingClientId, setEditingClientId] = useState(false);
  const [confirmDeleteClientId, setConfirmDeleteClientId] = useState(false);
  const [confirmLocalClear, setConfirmLocalClear] = useState(false);
  const [confirmDriveDelete, setConfirmDriveDelete] = useState(false);
  const [clearingLocal, setClearingLocal] = useState(false);
  const [deletingDrive, setDeletingDrive] = useState(false);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [token, setToken] = useState("");
  const [profile, setProfile] = useState(null);
  const [connected, setConnected] = useState(
    () => localStorage.getItem(CONNECTED_KEY) === "true",
  );
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState(
    () => localStorage.getItem(PENDING_KEY) === "true",
  );
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState(
    () => localStorage.getItem(LAST_SYNC_KEY) || "",
  );
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [remoteBackup, setRemoteBackup] = useState("");
  const [remoteDialog, setRemoteDialog] = useState(false);
  const [restorePin, setRestorePin] = useState("");
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [localHasChanges, setLocalHasChanges] = useState(false);
  const tokenClient = useRef(null);
  const timer = useRef(null);
  const syncingRef = useRef(false);
  const pendingRef = useRef(false);
  const rerunRef = useRef(false);
  const syncNowRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const loadConfig = async () => {
      try {
        const records = await getEncryptedObjects("objetos", encryptionKey);
        const savedClientId =
          records.find((record) => record.id === CLIENT_ID_RECORD_ID)?.value ||
          "";
        if (!cancelled) {
          setClientId(savedClientId);
          setClientIdDraft("");
          setEditingClientId(!savedClientId);
        }
      } catch {
        if (!cancelled)
          setError("No se pudo leer la configuración cifrada de Google Drive.");
      } finally {
        if (!cancelled) setLoadingConfig(false);
      }
    };
    loadConfig();
    window.addEventListener("gestiona-vault-updated", loadConfig);
    return () => {
      cancelled = true;
      window.removeEventListener("gestiona-vault-updated", loadConfig);
    };
  }, [encryptionKey]);

  useEffect(() => {
    let cancelled = false;
    const initialize = () =>
      loadGoogleIdentity()
        .then(() => {
          if (!cancelled) setGisReady(true);
        })
        .catch(() => {
          if (!cancelled) setGisReady(false);
        });
    if (navigator.onLine) initialize();
    const retry = () => initialize();
    window.addEventListener("online", retry);
    return () => {
      cancelled = true;
      window.removeEventListener("online", retry);
    };
  }, []);

  const markPending = useCallback(() => {
    pendingRef.current = true;
    localStorage.setItem(PENDING_KEY, "true");
    setPending(true);
    setLocalHasChanges(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (localStorage.getItem(LAST_SYNC_KEY))
      return () => {
        cancelled = true;
      };
    getEncryptedObjects("objetos", encryptionKey)
      .then((records) => {
        const hasUserData = records.some(
          (record) => !["app-setting", "deleted"].includes(record.recordType),
        );
        if (!cancelled && hasUserData) markPending();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [encryptionKey, markPending]);

  const syncNow = async (accessToken) => {
    if (!accessToken || !navigator.onLine) return;
    if (syncingRef.current) {
      rerunRef.current = true;
      return;
    }
    syncingRef.current = true;
    setSyncing(true);
    setError("");
    let foundOtherVault = false;
    try {
      const file = await findDriveFile(accessToken);
      if (!file) {
        await uploadDriveFile(
          accessToken,
          null,
          await createEncryptedBackup(encryptionKey),
        );
        setNotice("Bóveda cifrada guardada en Google Drive.");
      } else {
        const remote = await downloadDriveFile(accessToken, file.id);
        setRemoteBackup(remote);
        try {
          await mergeDriveBackup(remote, encryptionKey);
          const mergedBackup = await createEncryptedBackup(encryptionKey);
          await uploadDriveFile(accessToken, file, mergedBackup);
          setNotice("Datos sincronizados con Google Drive.");
          setLocalHasChanges(false);
        } catch (cause) {
          if (cause.message?.includes("otra bóveda")) {
            foundOtherVault = true;
            setRemoteDialog(true);
            setNotice("");
            pendingRef.current = true;
            setPending(true);
            localStorage.setItem(PENDING_KEY, "true");
          } else throw cause;
        }
      }
      if (!foundOtherVault) {
        pendingRef.current = false;
        setPending(false);
        setLocalHasChanges(false);
        localStorage.removeItem(PENDING_KEY);
        const syncedAt = new Date().toLocaleString("es-ES", {
          dateStyle: "short",
          timeStyle: "short",
        });
        localStorage.setItem(LAST_SYNC_KEY, syncedAt);
        setLastSync(syncedAt);
      }
    } catch (cause) {
      if (cause.status === 401) setToken("");
      setError(cause.message || "No se pudo sincronizar.");
      pendingRef.current = true;
      setPending(true);
      localStorage.setItem(PENDING_KEY, "true");
    } finally {
      syncingRef.current = false;
      setSyncing(false);
      if (rerunRef.current) {
        rerunRef.current = false;
        timer.current = window.setTimeout(
          () => syncNowRef.current?.(accessToken),
          250,
        );
      }
    }
  };
  useEffect(() => {
    syncNowRef.current = syncNow;
  });

  useEffect(() => {
    const changed = () => {
      markPending();
      if (!connected || !token || !navigator.onLine) return;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => syncNowRef.current?.(token), 900);
    };
    const onOnline = () => {
      setOnline(true);
      if (connected) markPending();
      if (connected && token) syncNowRef.current?.(token);
    };
    const onOffline = () => setOnline(false);
    window.addEventListener("gestiona-vault-changed", changed);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("gestiona-vault-changed", changed);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.clearTimeout(timer.current);
    };
  }, [connected, markPending, token]);

  const connect = async () => {
    setError("");
    if (!clientId) {
      setError("Guarda primero el ID de cliente OAuth de Google.");
      onClientIdMissing?.();
      return;
    }
    if (!navigator.onLine) {
      setError("Conéctate a internet para autorizar Google Drive.");
      return;
    }
    try {
      if (!window.google?.accounts?.oauth2)
        throw new Error("Google Identity Services no está listo");
      tokenClient.current = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: DRIVE_SCOPE,
        callback: (result) => {
          if (result.error || !result.access_token) {
            setError(
              result.error_description ||
                "Google no autorizó el acceso a Drive.",
            );
            return;
          }
          setToken(result.access_token);
          setConnected(true);
          localStorage.setItem(CONNECTED_KEY, "true");
          getGoogleProfile(result.access_token)
            .then(setProfile)
            .catch((cause) => setError(cause.message));
          void syncNow(result.access_token);
        },
        error_callback: (cause) =>
          setError(cause.message || "No se pudo abrir el acceso de Google."),
      });
      tokenClient.current.requestAccessToken({
        prompt: connected ? "" : "consent",
      });
    } catch {
      setError("No se pudo cargar el inicio de sesión de Google.");
    }
  };

  const saveClientId = async () => {
    const nextClientId = clientIdDraft.trim();
    if (!nextClientId) {
      setError("Introduce el ID de cliente OAuth de Google.");
      return;
    }
    setSavingConfig(true);
    setError("");
    setNotice("");
    try {
      if (nextClientId !== clientId) {
        if (token && window.google?.accounts?.oauth2)
          window.google.accounts.oauth2.revoke(token, () => {});
        setToken("");
        setConnected(false);
        localStorage.removeItem(CONNECTED_KEY);
      }
      await saveEncryptedObject(
        "objetos",
        {
          id: CLIENT_ID_RECORD_ID,
          recordType: "app-setting",
          value: nextClientId,
        },
        encryptionKey,
      );
      setClientId(nextClientId);
      setClientIdDraft("");
      setEditingClientId(false);
      setNotice("ID de Google guardado cifrado en este dispositivo.");
    } catch (cause) {
      setError(cause.message || "No se pudo guardar el ID de Google.");
    } finally {
      setSavingConfig(false);
    }
  };

  const deleteClientId = async () => {
    setSavingConfig(true);
    setError("");
    setNotice("");
    try {
      await deleteEncryptedObject(
        "objetos",
        CLIENT_ID_RECORD_ID,
        encryptionKey,
      );
      setClientId("");
      setClientIdDraft("");
      setEditingClientId(true);
      setConfirmDeleteClientId(false);
      setNotice(
        "ID eliminado de la bóveda cifrada. Guárdalo de nuevo antes de volver a autorizar Drive.",
      );
    } catch (cause) {
      setError(cause.message || "No se pudo borrar el ID de Google.");
    } finally {
      setSavingConfig(false);
    }
  };

  const disconnect = () => {
    if (token && window.google?.accounts?.oauth2)
      window.google.accounts.oauth2.revoke(token, () => {});
    setToken("");
    setConnected(false);
    setProfile(null);
    localStorage.removeItem(CONNECTED_KEY);
    setNotice(
      "Se ha desconectado Drive. Los datos locales siguen disponibles.",
    );
  };

  const clearLocalVault = async () => {
    if (syncingRef.current) return;
    setClearingLocal(true);
    setError("");
    window.clearTimeout(timer.current);
    disconnect();
    try {
      await deleteAllLocalData();
      localStorage.removeItem(PENDING_KEY);
      localStorage.removeItem(LAST_SYNC_KEY);
      setConfirmLocalClear(false);
      setClearingLocal(false);
      onLocalDataCleared();
    } catch (cause) {
      setError(cause.message || "No se pudieron borrar los datos locales.");
      setClearingLocal(false);
    }
  };

  const deleteRemoteVault = async () => {
    if (!token || !navigator.onLine || syncingRef.current) return;
    setDeletingDrive(true);
    setError("");
    window.clearTimeout(timer.current);
    try {
      const file = await findDriveFile(token);
      if (file) {
        await deleteDriveFile(token, file.id);
        disconnect();
        localStorage.removeItem(LAST_SYNC_KEY);
        setLastSync("");
        markPending();
        setNotice(
          "La bóveda de Drive se borró. Los datos de este dispositivo siguen intactos.",
        );
      } else {
        setNotice(
          "No se encontró ninguna bóveda de GestionA en Drive. Tus datos locales siguen intactos.",
        );
      }
      setConfirmDriveDelete(false);
    } catch (cause) {
      if (cause.status === 401) setToken("");
      setError(cause.message || "No se pudo borrar la bóveda de Drive.");
    } finally {
      setDeletingDrive(false);
    }
  };

  const restoreRemote = async () => {
    setRestoreBusy(true);
    setError("");
    try {
      const key = await importEncryptedBackup(remoteBackup, restorePin);
      onKeyChanged(key);
      window.dispatchEvent(new Event("gestiona-vault-changed"));
      const updated = await createEncryptedBackup(key);
      const file = await findDriveFile(token);
      await uploadDriveFile(token, file, updated);
      setRemoteDialog(false);
      setRestorePin("");
      setLocalHasChanges(false);
      setNotice("Bóveda restaurada y vinculada con Google Drive.");
      pendingRef.current = false;
      setPending(false);
      localStorage.removeItem(PENDING_KEY);
      const syncedAt = new Date().toLocaleString("es-ES", {
        dateStyle: "short",
        timeStyle: "short",
      });
      localStorage.setItem(LAST_SYNC_KEY, syncedAt);
      setLastSync(syncedAt);
    } catch (cause) {
      setError(cause.message || "No se pudo restaurar la bóveda de Drive.");
    } finally {
      setRestoreBusy(false);
    }
  };

  useEffect(() => {
    onDriveStatusChange?.({
      clientConfigured: Boolean(clientId.trim()),
      connected,
      authorized: Boolean(token),
      profile,
      pending: Boolean(clientId.trim()) && pending,
      syncing,
      online,
      lastSync,
    });
  }, [
    clientId,
    connected,
    token,
    profile,
    pending,
    syncing,
    online,
    lastSync,
    onDriveStatusChange,
  ]);

  useEffect(() => {
    onDriveActionsChange?.({
      authorize: connect,
      sync: () => (token ? syncNow(token) : connect()),
      disconnect,
    });
  });

  if (!active) return null;
  const needsConfig = !clientId;
  return (
    <>
      <section className="mx-auto grid w-full max-w-4xl gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Cloud className="size-5" />
          </span>
          <div>
            <h3 className="font-heading font-semibold">
              Sincronización con Google Drive
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Sincroniza una copia cifrada de tu bóveda entre dispositivos.
              Google no puede leer tus tickets, fotos, suscripciones ni PIN.
            </p>
          </div>
        </div>
        <div className="grid gap-2 rounded-xl border p-4">
          <Label htmlFor="google-drive-client-id">
            ID de cliente OAuth de Google
          </Label>
          {clientId && !editingClientId ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto text-sm text-muted-foreground">
                ID guardado y oculto
              </span>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setClientIdDraft("");
                  setEditingClientId(true);
                }}
                disabled={savingConfig}
              >
                Modificar
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => setConfirmDeleteClientId(true)}
                disabled={savingConfig}
              >
                Borrar ID
              </Button>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="google-drive-client-id"
                  value={clientIdDraft}
                  onChange={(event) => setClientIdDraft(event.target.value)}
                  placeholder="Pega aquí el nuevo ID OAuth"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={loadingConfig || savingConfig}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={saveClientId}
                  disabled={
                    loadingConfig || savingConfig || !clientIdDraft.trim()
                  }
                >
                  {savingConfig ? "Guardando…" : "Guardar ID cifrado"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setClientIdDraft("");
                    setEditingClientId(false);
                  }}
                  disabled={savingConfig || !clientId}
                >
                  Cancelar
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Crea un cliente web en Google Cloud y habilita Drive API. El ID
                se guarda cifrado en IndexedDB y se incluye cifrado en la
                sincronización. El campo queda oculto tras guardarlo.
              </p>
            </>
          )}
          <p className="text-xs text-muted-foreground">
            El ID de cliente OAuth es público. No pegues aquí un client secret;
            una app web no puede ocultar ese tipo de secreto.
          </p>
          <Dialog
            open={confirmDeleteClientId}
            onOpenChange={(open) => {
              if (!savingConfig) setConfirmDeleteClientId(open);
            }}
          >
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <AlertTriangle className="size-5 text-destructive" />
                  ¿Borrar el ID de cliente?
                </DialogTitle>
                <DialogDescription>
                  Se eliminará de esta bóveda y se sincronizará la eliminación
                  con Drive si esta sesión está conectada. Para volver a
                  autorizar Google tendrás que introducir el ID otra vez.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmDeleteClientId(false)}
                  disabled={savingConfig}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={deleteClientId}
                  disabled={savingConfig}
                >
                  {savingConfig ? "Borrando…" : "Borrar ID"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!connected ? (
            <Button
              type="button"
              onClick={connect}
              disabled={!online || !clientId || !gisReady}
              className="gap-2"
            >
              <Cloud className="size-4" />
              Conectar Google Drive
            </Button>
          ) : (
            <>
              <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1.5 text-sm text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="size-4" />
                Drive conectado
              </span>
              <Button
                type="button"
                variant="outline"
                onClick={() => (token ? syncNow(token) : connect())}
                disabled={!online || syncing}
                className="gap-2"
              >
                {syncing ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <RefreshCw className="size-4" />
                )}
                {syncing
                  ? "Sincronizando…"
                  : token
                    ? "Sincronizar ahora"
                    : "Volver a autorizar"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={disconnect}
                disabled={syncing}
              >
                Desconectar
              </Button>
            </>
          )}
          {!online && (
            <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <CloudOff className="size-4" />
              Sin conexión
            </span>
          )}
        </div>
        {needsConfig && !loadingConfig && (
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-800 dark:text-amber-300">
            Guarda el ID de cliente OAuth web para habilitar la conexión con
            Drive.
          </p>
        )}
        {connected && clientId && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>
              {lastSync
                ? `Última sincronización: ${lastSync}`
                : pending || localHasChanges
                  ? "Hay cambios pendientes de sincronizar"
                  : "Esperando cambios"}
            </span>
            {!token && (
              <span>Autoriza Drive para sincronizar en esta sesión.</span>
            )}
          </div>
        )}
        {connected && !token && (
          <p className="text-xs text-muted-foreground">
            Google no permite conservar un token de acceso permanente en la app.
            Tras recargar o caducar, vuelve a autorizar desde este ajuste.
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="text-sm text-emerald-700 dark:text-emerald-400"
          >
            {notice}
          </p>
        )}
        {pending && connected && clientId && !online && (
          <p className="text-sm text-muted-foreground">
            Los cambios permanecen cifrados en este dispositivo y se
            sincronizarán al volver a estar online.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Dialog
          open={remoteDialog}
          onOpenChange={(open) => {
            if (!restoreBusy) {
              setRemoteDialog(open);
              if (!open) setRestorePin("");
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="size-5 text-amber-600" />
                Hay otra bóveda en Google Drive
              </DialogTitle>
              <DialogDescription>
                Para vincular este dispositivo, se reemplazarán sus datos
                locales con la copia cifrada de Drive, incluidos tickets, fotos
                y PIN. Introduce el PIN de esa bóveda. Si tienes datos locales
                que quieras conservar, cancela y expórtalos antes.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor="drive-restore-pin">
                PIN de la bóveda guardada en Drive
              </Label>
              <Input
                id="drive-restore-pin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={restorePin}
                onChange={(event) =>
                  setRestorePin(event.target.value.replace(/\D/g, ""))
                }
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={restoreBusy}
                onClick={() => setRemoteDialog(false)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={restoreBusy || restorePin.length !== 6}
                onClick={restoreRemote}
              >
                {restoreBusy ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" />
                    Restaurando…
                  </>
                ) : (
                  "Reemplazar con la copia de Drive"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>
      <section className="mx-auto mt-8 grid w-full max-w-4xl gap-4 rounded-2xl border border-destructive/30 bg-card p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <Trash2 className="size-5" />
          </span>
          <div>
            <h3 className="font-heading font-semibold">Borrado local</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Borra de este dispositivo las suscripciones, los tickets y fotos,
              los ajustes cifrados, la pregunta de recuperación y el PIN.
            </p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          No borra ni modifica la copia de Google Drive. Después del borrado
          volverás a la pantalla de registro.
        </p>
        <Button
          type="button"
          variant="destructive"
          className="w-fit gap-2"
          onClick={() => setConfirmLocalClear(true)}
          disabled={syncing || clearingLocal}
        >
          <Trash2 className="size-4" />
          Borrado local
        </Button>
        <Dialog
          open={confirmLocalClear}
          onOpenChange={(open) => {
            if (!clearingLocal) setConfirmLocalClear(open);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="size-5 text-destructive" />
                ¿Borrar todos los datos locales?
              </DialogTitle>
              <DialogDescription>
                Se borrarán permanentemente de esta instalación todos los datos
                de IndexedDB, incluido el PIN y la configuración de Drive. La
                copia de Google Drive no se tocará. Esta acción no se puede
                deshacer.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmLocalClear(false)}
                disabled={clearingLocal}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={clearLocalVault}
                disabled={clearingLocal || syncing}
              >
                {clearingLocal ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" />
                    Borrando datos locales…
                  </>
                ) : (
                  "Sí, borrar solo los datos locales"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>
      <section className="mx-auto mt-8 grid w-full max-w-4xl gap-4 rounded-2xl border border-destructive/30 bg-card p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <CloudOff className="size-5" />
          </span>
          <div>
            <h3 className="font-heading font-semibold">
              Borrar bóveda de Google Drive
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Elimina permanentemente la copia cifrada guardada en Drive. Los
              datos de este dispositivo no se borrarán.
            </p>
          </div>
        </div>
        {(!token || !online) && (
          <p className="text-sm text-muted-foreground">
            Conecta Drive y asegúrate de estar online para borrar la copia
            remota.
          </p>
        )}
        <Button
          type="button"
          variant="destructive"
          className="w-fit gap-2"
          onClick={() => setConfirmDriveDelete(true)}
          disabled={!connected || !token || !online || syncing || deletingDrive}
        >
          <Trash2 className="size-4" />
          Borrar bóveda de Drive
        </Button>
        <Dialog
          open={confirmDriveDelete}
          onOpenChange={(open) => {
            if (!deletingDrive) setConfirmDriveDelete(open);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="size-5 text-destructive" />
                ¿Borrar la bóveda de Google Drive?
              </DialogTitle>
              <DialogDescription>
                Se eliminará permanentemente la copia cifrada de GestionA en
                Drive. No borra los datos locales. Al terminar, Drive se
                desconectará para evitar que la copia se vuelva a subir
                automáticamente; podrás reconectarlo después.
              </DialogDescription>
            </DialogHeader>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDriveDelete(false)}
                disabled={deletingDrive}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={deleteRemoteVault}
                disabled={deletingDrive || syncing || !token || !online}
              >
                {deletingDrive ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" />
                    Borrando copia de Drive…
                  </>
                ) : (
                  "Sí, borrar solo la bóveda de Drive"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>
    </>
  );
}
