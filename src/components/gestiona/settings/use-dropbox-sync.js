import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../i18n/use-i18n";
import {
  deleteDropboxVault,
  downloadDropboxVault,
  finishDropboxLogin,
  forgetDropboxSession,
  getDropboxEmail,
  getDropboxRevision,
  hasDropboxSession,
  startDropboxLogin,
  uploadDropboxVault,
} from "../libs/dropbox";
import { getCloudKey, getOwnKey, setOwnKey } from "../libs/cloud-keys";
import { syncVault } from "../libs/sync";

const PENDING_KEY = "gestiona-dropbox-sync-pending";
const LAST_SYNC_KEY = "gestiona-dropbox-last-sync";
const PULL_INTERVAL = 60_000;
const MAX_CONFLICTS = 3;

export function useDropboxSync(encryptionKey) {
  const { t } = useI18n();
  const [connected, setConnected] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [ownKey, setOwnKeyState] = useState(() => getOwnKey("dropbox"));
  const [email, setEmail] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState(
    () => localStorage.getItem(PENDING_KEY) === "true",
  );
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState(
    () => localStorage.getItem(LAST_SYNC_KEY) || "",
  );
  const [error, setError] = useState("");
  const [otherVault, setOtherVault] = useState("");
  const running = useRef(false);
  const rerun = useRef(false);
  const lastRevision = useRef(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([finishDropboxLogin(), hasDropboxSession()])
      .then(([login, saved]) => {
        if (cancelled) return;
        setError(login.error);
        setAuthorized(saved);
        setConnected(saved);
      })
      .catch((cause) => console.error("No se pudo leer la sesión", cause));
    return () => {
      cancelled = true;
    };
  }, []);

  const markPending = (value) => {
    if (value) localStorage.setItem(PENDING_KEY, "true");
    else localStorage.removeItem(PENDING_KEY);
    setPending(value);
  };

  const syncOnce = async () => {
    for (let attempt = 1; ; attempt += 1) {
      let revision = await getDropboxRevision();
      const unchanged = revision && revision === lastRevision.current;
      if (unchanged && localStorage.getItem(PENDING_KEY) !== "true") return;
      try {
        await syncVault(
          {
            read: () => (revision ? downloadDropboxVault() : null),
            write: async (contents) => {
              revision = await uploadDropboxVault(contents, revision);
            },
          },
          encryptionKey,
          "dropbox",
        );
        lastRevision.current = revision;
        return;
      } catch (cause) {
        // Another device wrote in between: merge its copy and try again.
        if (cause.code !== "conflict" || attempt === MAX_CONFLICTS) throw cause;
      }
    }
  };

  const runSync = async () => {
    if (!navigator.onLine) return;
    if (running.current) {
      rerun.current = true;
      return;
    }
    running.current = true;
    setSyncing(true);
    setError("");
    try {
      do {
        rerun.current = false;
        await syncOnce();
        if (!rerun.current) markPending(false);
      } while (rerun.current);
      const now = new Date().toISOString();
      localStorage.setItem(LAST_SYNC_KEY, now);
      setLastSync(now);
    } catch (cause) {
      if (cause.code === "expired") setAuthorized(false);
      if (cause.code === "other-vault") setOtherVault(cause.remote);
      else setError(cause.message || t("sync.error"));
      markPending(true);
    } finally {
      running.current = false;
      setSyncing(false);
    }
  };

  const runSyncRef = useRef(runSync);
  useEffect(() => {
    runSyncRef.current = runSync;
  });

  const active = connected && authorized && !otherVault;
  useEffect(() => {
    if (!active) return undefined;
    let timer;
    const schedule = (delay) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => runSyncRef.current(), delay);
    };
    const onChanged = (event) => {
      if (event.detail?.source === "dropbox") return;
      localStorage.setItem(PENDING_KEY, "true");
      setPending(true);
      schedule(900);
    };
    const pull = () => {
      if (document.visibilityState === "visible") runSyncRef.current();
    };
    const onConnection = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) schedule(0);
    };
    schedule(0);
    getDropboxEmail()
      .then(setEmail)
      .catch(() => {});
    const interval = window.setInterval(pull, PULL_INTERVAL);
    window.addEventListener("gestiona-vault-changed", onChanged);
    window.addEventListener("online", onConnection);
    window.addEventListener("offline", onConnection);
    document.addEventListener("visibilitychange", pull);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
      window.removeEventListener("gestiona-vault-changed", onChanged);
      window.removeEventListener("online", onConnection);
      window.removeEventListener("offline", onConnection);
      document.removeEventListener("visibilitychange", pull);
    };
  }, [active]);

  const connect = async () => {
    setError("");
    if (!navigator.onLine) {
      setError(t("sync.offline"));
      return;
    }
    await startDropboxLogin();
  };

  const disconnect = async () => {
    setConnected(false);
    setAuthorized(false);
    setEmail("");
    setLastSync("");
    setError("");
    markPending(false);
    localStorage.removeItem(LAST_SYNC_KEY);
    lastRevision.current = null;
    await forgetDropboxSession({ revoke: navigator.onLine });
  };

  const changeKey = async (key) => {
    // A session only works with the key that opened it.
    if (connected) await disconnect();
    setOwnKey("dropbox", key);
    setOwnKeyState(key);
  };

  return {
    available: Boolean(ownKey || getCloudKey("dropbox")),
    ownKey,
    connected,
    authorized,
    profile: { email },
    online,
    pending,
    syncing,
    lastSync,
    error,
    otherVault,
    connect,
    connectWithKey: async (key) => {
      await changeKey(key);
      await connect();
    },
    removeKey: () => changeKey(""),
    disconnect,
    sync: () => (authorized ? runSync() : connect()),
    dismissOtherVault: () => setOtherVault(""),
    rejectOtherVault: async () => {
      setOtherVault("");
      await disconnect();
    },
    deleteRemoteVault: async () => {
      await deleteDropboxVault();
      await disconnect();
    },
  };
}
