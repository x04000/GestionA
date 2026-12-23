import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../i18n/use-i18n";
import {
  askFilePermission,
  createLinkedFile,
  forgetLinkedFile,
  getLinkedFile,
  hasFilePermission,
  linkedFileStorage,
  linkedFileSupported,
  openLinkedFile,
  rememberLinkedFile,
} from "../libs/linked-file";
import { syncVault } from "../libs/sync";

export function useFileSync(encryptionKey) {
  const { t } = useI18n();
  const [handle, setHandle] = useState(null);
  const [authorized, setAuthorized] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState("");
  const [error, setError] = useState("");
  const [otherVault, setOtherVault] = useState("");
  const running = useRef(false);
  const rerun = useRef(false);

  useEffect(() => {
    if (!linkedFileSupported) return;
    getLinkedFile()
      .then(async (saved) => {
        if (!saved) return;
        setAuthorized(await hasFilePermission(saved));
        setHandle(saved);
      })
      .catch((cause) => console.error("No se pudo leer el archivo", cause));
  }, []);

  const runSync = async (target = handle) => {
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
        await syncVault(linkedFileStorage(target), encryptionKey, "file");
      } while (rerun.current);
      setLastSync(new Date().toISOString());
    } catch (cause) {
      if (cause.code === "other-vault") setOtherVault(cause.remote);
      else if (cause.name === "NotAllowedError") setAuthorized(false);
      else if (cause.name === "NotFoundError") setError(t("file.missing"));
      else setError(cause.message || t("sync.error"));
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
    if (!handle || !authorized) return undefined;
    let timer;
    const schedule = (delay) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => runSyncRef.current(), delay);
    };
    const onChanged = (event) => {
      if (event.detail?.source !== "file") schedule(900);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") schedule(0);
    };
    schedule(0);
    window.addEventListener("gestiona-vault-changed", onChanged);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("gestiona-vault-changed", onChanged);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [handle, authorized]);

  const link = async (pick) => {
    setError("");
    try {
      const picked = await pick();
      if (!(await askFilePermission(picked))) {
        setError(t("file.denied"));
        return;
      }
      await rememberLinkedFile(picked);
      setAuthorized(true);
      setHandle(picked);
    } catch (cause) {
      // Closing the file picker is not an error.
      if (cause.name !== "AbortError") setError(t("file.openError"));
    }
  };

  const unlink = async () => {
    await forgetLinkedFile();
    setHandle(null);
    setAuthorized(false);
    setLastSync("");
    setError("");
  };

  return {
    supported: linkedFileSupported,
    connected: Boolean(handle),
    name: handle?.name ?? "",
    authorized,
    syncing,
    lastSync,
    error,
    otherVault,
    linkNew: () => link(createLinkedFile),
    linkExisting: () => link(openLinkedFile),
    sync: async () => {
      if (authorized) await runSync();
      else if (await askFilePermission(handle)) setAuthorized(true);
      else setError(t("file.denied"));
    },
    unlink,
    dismissOtherVault: () => setOtherVault(""),
    rejectOtherVault: async () => {
      setOtherVault("");
      await unlink();
    },
  };
}
