import { createEncryptedBackup, mergeBackup } from "./idb";

/**
 * Two-way sync with any place that can hold one encrypted copy.
 * `source` lets that place ignore the change event it caused itself.
 */
export async function syncVault({ read, write }, key, source) {
  const remote = await read();
  let remoteStale = true;
  if (remote) {
    try {
      const result = await mergeBackup(remote, key);
      remoteStale = result.remoteStale;
      if (result.localChanged)
        window.dispatchEvent(
          new CustomEvent("gestiona-vault-changed", { detail: { source } }),
        );
    } catch (cause) {
      if (cause.code === "other-vault") cause.remote = remote;
      throw cause;
    }
  }
  if (remoteStale) await write(await createEncryptedBackup(key));
}
