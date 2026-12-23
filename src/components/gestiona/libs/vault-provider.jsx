import { useEffect, useState } from "react";
import { catchUp, chargeFor, isSubscription } from "../subscriptions/billing";
import {
  deleteEncryptedObject,
  getEncryptedObjects,
  saveEncryptedObject,
} from "./idb";
import {
  defaultPreferences,
  PREFERENCES_ID,
  VaultContext,
} from "./vault-context";

const mergeRecords = (current, changed) => {
  const byId = new Map(current.map((record) => [record.id, record]));
  changed.forEach((record) => byId.set(record.id, record));
  return [...byId.values()];
};

async function readVault(key) {
  const values = await getEncryptedObjects("gestiona", key);
  const ids = new Set(values.map((value) => value.id));
  const changed = [];
  for (const item of values) {
    if (!isSubscription(item) || item.paused) continue;
    const result = catchUp(item);
    if (!result) continue;
    changed.push(
      ...result.missed
        .map((date) => chargeFor(item, date))
        .filter((charge) => !ids.has(charge.id)),
      result.subscription,
    );
  }
  for (const record of changed)
    await saveEncryptedObject("gestiona", record, key);
  return mergeRecords(values, changed);
}

export function VaultProvider({ encryptionKey, children }) {
  const [records, setRecords] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    let running = false;
    let stale = false;
    let timer;

    const load = async () => {
      if (running) {
        stale = true;
        return;
      }
      running = true;
      try {
        do {
          stale = false;
          const values = await readVault(encryptionKey);
          if (!cancelled && !stale) {
            setRecords(values);
            setStatus("ready");
          }
        } while (stale && !cancelled);
      } catch (cause) {
        console.error("No se pudo descifrar la bóveda", cause);
        if (!cancelled) setStatus("error");
      } finally {
        running = false;
      }
    };
    const onChanged = () => {
      if (running) stale = true;
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    const reloadAtMidnight = () => {
      const now = new Date();
      const midnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1,
      );
      timer = window.setTimeout(() => {
        load();
        reloadAtMidnight();
      }, midnight - now);
    };

    load();
    reloadAtMidnight();
    window.addEventListener("gestiona-vault-updated", load);
    window.addEventListener("gestiona-vault-changed", onChanged);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("gestiona-vault-updated", load);
      window.removeEventListener("gestiona-vault-changed", onChanged);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [encryptionKey]);

  const save = async (...changed) => {
    for (const record of changed)
      await saveEncryptedObject("gestiona", record, encryptionKey);
    setRecords((current) => mergeRecords(current, changed));
  };
  const remove = async (...ids) => {
    for (const id of ids)
      await deleteEncryptedObject("gestiona", id, encryptionKey);
    setRecords((current) =>
      current.filter((record) => !ids.includes(record.id)),
    );
  };

  const preferences = {
    ...defaultPreferences,
    ...records.find((record) => record.id === PREFERENCES_ID),
  };
  const ofType = (type) =>
    records.filter((record) => record.recordType === type);

  return (
    <VaultContext.Provider
      value={{
        status,
        records,
        save,
        remove,
        subscriptions: records.filter(isSubscription),
        charges: ofType("charge"),
        tickets: ofType("ticket"),
        ticketCategories: ofType("ticket-category"),
        paymentMethods: ofType("payment-method"),
        preferences,
        savePreferences: (changes) =>
          save({
            ...preferences,
            ...changes,
            id: PREFERENCES_ID,
            recordType: "app-setting",
          }),
      }}
    >
      {children}
    </VaultContext.Provider>
  );
}
