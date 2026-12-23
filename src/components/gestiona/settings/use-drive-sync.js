import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../i18n/use-i18n";
import {
  deleteDriveFile,
  downloadDriveFile,
  DRIVE_CONNECTED_KEY,
  endSession,
  findDriveFile,
  getGoogleProfile,
  getSessionToken,
  loadGoogleIdentity,
  requestToken,
  uploadDriveFile,
} from "../libs/drive";
import { getCloudKey, getOwnKey, setOwnKey } from "../libs/cloud-keys";
import { syncVault } from "../libs/sync";
import { useVault } from "../libs/vault-context";

const PENDING_KEY = "gestiona-drive-sync-pending";
// Lets Google renew the session without asking which account to use.
const ACCOUNT_KEY = "gestiona-drive-account";
const LAST_SYNC_KEY = "gestiona-drive-last-sync";
const CLIENT_ID_RECORD_ID = "setting:google-drive-client-id";
const MIN_PULL_INTERVAL = 60_000;

export function useDriveSync(encryptionKey) {
  const { t } = useI18n();
  const { records, save, remove } = useVault();
  const [connected, setConnected] = useState(
    () => localStorage.getItem(DRIVE_CONNECTED_KEY) === "true",
  );
  const [authorized, setAuthorized] = useState(() =>
    Boolean(getSessionToken()),
  );
  const [profile, setProfile] = useState(null);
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
  const lastRun = useRef(0);
  const renewalFailed = useRef(false);

  const [localKey, setLocalKey] = useState(() => getOwnKey("drive"));
  // It also travels in the vault, so linked devices get it on their own.
  const ownKey =
    records.find((record) => record.id === CLIENT_ID_RECORD_ID)?.value ||
    localKey;
  const clientId = ownKey || getCloudKey("drive");

  const markPending = (value) => {
    if (value) localStorage.setItem(PENDING_KEY, "true");
    else localStorage.removeItem(PENDING_KEY);
    setPending(value);
  };

  /** Google's popup is only allowed right after the person does something. */
  const renewSession = async () => {
    const canAsk =
      clientId && navigator.userActivation?.isActive && !renewalFailed.current;
    if (!canAsk) return "";
    try {
      return await requestToken(clientId, {
        hint: localStorage.getItem(ACCOUNT_KEY) ?? "",
      });
    } catch (cause) {
      // Not asked again until the person presses the resume button.
      renewalFailed.current = true;
      console.warn("Google no ha renovado la sesión", cause);
      return "";
    }
  };

  const runSync = async () => {
    if (!navigator.onLine) return;
    if (running.current) {
      rerun.current = true;
      return;
    }
    running.current = true;
    const token = getSessionToken() || (await renewSession());
    setAuthorized(Boolean(token));
    if (!token) {
      running.current = false;
      return;
    }
    setSyncing(true);
    setError("");
    try {
      do {
        rerun.current = false;
        const file = await findDriveFile(token);
        await syncVault(
          {
            read: () => (file ? downloadDriveFile(token, file.id) : null),
            write: (contents) => uploadDriveFile(token, file, contents),
          },
          encryptionKey,
          "drive",
        );
      } while (rerun.current);
      lastRun.current = Date.now();
      markPending(false);
      const now = new Date().toISOString();
      localStorage.setItem(LAST_SYNC_KEY, now);
      setLastSync(now);
    } catch (cause) {
      if (cause.status === 401) {
        endSession();
        setAuthorized(false);
      }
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

  useEffect(() => {
    if (!connected) return undefined;
    let timer;
    const schedule = (delay) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => runSyncRef.current(), delay);
    };
    const onChanged = (event) => {
      if (event.detail?.source === "drive") return;
      localStorage.setItem(PENDING_KEY, "true");
      setPending(true);
      schedule(900);
    };
    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastRun.current > MIN_PULL_INTERVAL
      )
        schedule(0);
    };
    const onConnection = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) schedule(0);
    };
    // Google opens a popup, so its script has to be ready before the click.
    loadGoogleIdentity().catch(() => {});
    schedule(0);
    window.addEventListener("gestiona-vault-changed", onChanged);
    window.addEventListener("online", onConnection);
    window.addEventListener("offline", onConnection);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("gestiona-vault-changed", onChanged);
      window.removeEventListener("online", onConnection);
      window.removeEventListener("offline", onConnection);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [connected]);

  const connect = async (key = clientId) => {
    setError("");
    if (!navigator.onLine) {
      setError(t("sync.offline"));
      return;
    }
    try {
      const token = await requestToken(key, {
        firstTime: !connected,
        hint: localStorage.getItem(ACCOUNT_KEY) ?? "",
      });
      renewalFailed.current = false;
      setAuthorized(true);
      setConnected(true);
      localStorage.setItem(DRIVE_CONNECTED_KEY, "true");
      getGoogleProfile(token)
        .then((account) => {
          setProfile(account);
          if (account?.email) localStorage.setItem(ACCOUNT_KEY, account.email);
        })
        .catch(() => {});
      await runSync();
    } catch (cause) {
      setError(cause.message);
    }
  };

  const disconnect = () => {
    endSession({ revoke: true });
    setAuthorized(false);
    setConnected(false);
    setProfile(null);
    markPending(false);
    localStorage.removeItem(DRIVE_CONNECTED_KEY);
    localStorage.removeItem(ACCOUNT_KEY);
  };

  return {
    available: Boolean(clientId),
    ownKey,
    connected,
    authorized,
    profile,
    online,
    pending,
    syncing,
    lastSync,
    error,
    otherVault,
    connect: () => connect(),
    disconnect,
    sync: () => (getSessionToken() ? runSync() : connect()),
    dismissOtherVault: () => setOtherVault(""),
    rejectOtherVault: () => {
      setOtherVault("");
      disconnect();
    },
    // Google's popup needs the click to be recent, so it goes first.
    connectWithKey: async (key) => {
      disconnect();
      setOwnKey("drive", key);
      setLocalKey(key);
      const connecting = connect(key);
      await save({
        id: CLIENT_ID_RECORD_ID,
        recordType: "app-setting",
        value: key,
      });
      await connecting;
    },
    removeKey: async () => {
      disconnect();
      setOwnKey("drive", "");
      setLocalKey("");
      await remove(CLIENT_ID_RECORD_ID);
    },
    deleteRemoteVault: async () => {
      const token = getSessionToken();
      if (!token) throw new Error(t("drive.expired"));
      const file = await findDriveFile(token);
      if (!file) throw new Error(t("drive.noVault"));
      await deleteDriveFile(token, file.id);
      disconnect();
      localStorage.removeItem(LAST_SYNC_KEY);
      setLastSync("");
    },
  };
}
