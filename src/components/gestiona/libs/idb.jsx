import { openDB } from "idb";

const DB_NAME = "gestiona-idb";
const DB_VERSION = 2;
const DEFAULT_STORE = "objetos";
const STORES = ["objetos", "priv"];
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const PIN_ITERATIONS = 310000;
const PURPOSE = "gestiona-vault-key-v1";

const encode = (bytes) =>
  btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
const decode = (value) =>
  Uint8Array.from(atob(value), (character) => character.charCodeAt(0));

export const recoveryQuestions = [
  { id: "first-school", label: "¿Cómo se llamaba tu primer colegio?" },
  { id: "first-pet", label: "¿Cuál fue el nombre de tu primera mascota?" },
  { id: "birth-city", label: "¿En qué ciudad naciste?" },
  { id: "custom", label: "Pregunta personalizada" },
];

export async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      STORES.forEach((storeName) => {
        if (!db.objectStoreNames.contains(storeName))
          db.createObjectStore(storeName, { keyPath: "id" });
      });
    },
  });
}

export async function addObject(storeName = DEFAULT_STORE, value) {
  if (!value || !value.id)
    throw new Error("El objeto debe tener una propiedad id");
  const db = await getDb();
  const result = await db.put(storeName, value);
  if (storeName === "objetos" || storeName === "priv") notifyVaultChanged();
  return result;
}
export async function getObjectById(storeName = DEFAULT_STORE, id) {
  const db = await getDb();
  return db.get(storeName, id);
}
export async function getAllObjects(storeName = DEFAULT_STORE) {
  const db = await getDb();
  return db.getAll(storeName);
}
export async function updateObject(storeName = DEFAULT_STORE, value) {
  return addObject(storeName, value);
}
export async function deleteObject(storeName = DEFAULT_STORE, id) {
  const db = await getDb();
  const result = await db.delete(storeName, id);
  if (storeName === "objetos" || storeName === "priv") notifyVaultChanged();
  return result;
}
export async function deleteAllObjects(storeName = DEFAULT_STORE) {
  const db = await getDb();
  const tx = db.transaction(storeName, "readwrite");
  await tx.objectStore(storeName).clear();
  await tx.done;
  if (storeName === "objetos" || storeName === "priv") notifyVaultChanged();
}

export async function deleteAllLocalData() {
  const db = await getDb();
  const tx = db.transaction(STORES, "readwrite");
  STORES.forEach((storeName) => tx.objectStore(storeName).clear());
  await tx.done;
}

function notifyVaultChanged() {
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event("gestiona-vault-changed"));
}

async function deriveKey(secret, salt) {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: PIN_ITERATIONS, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function encrypt(value, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(JSON.stringify(value)),
  );
  return { iv: encode(iv), ciphertext: encode(new Uint8Array(ciphertext)) };
}

async function decrypt(record, key) {
  const cleartext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode(record.iv) },
    key,
    decode(record.ciphertext),
  );
  return JSON.parse(decoder.decode(cleartext));
}

async function newPinWrapping(pin, rawVaultKey) {
  const pinSalt = crypto.getRandomValues(new Uint8Array(16));
  const wrappingKey = await deriveKey(pin, pinSalt);
  return {
    pinSalt: encode(pinSalt),
    pinVerifier: await encrypt({ purpose: PURPOSE }, wrappingKey),
    pinEnvelope: await encrypt({ vaultKey: encode(rawVaultKey) }, wrappingKey),
  };
}

async function unlockCredential(pin, credential) {
  if (credential?.version !== 3) return null;
  const wrappingKey = await deriveKey(pin, decode(credential.pinSalt));
  try {
    const verifier = await decrypt(credential.pinVerifier, wrappingKey);
    if (verifier.purpose !== PURPOSE) return null;
    const envelope = await decrypt(credential.pinEnvelope, wrappingKey);
    return {
      key: await crypto.subtle.importKey(
        "raw",
        decode(envelope.vaultKey),
        { name: "AES-GCM" },
        false,
        ["encrypt", "decrypt"],
      ),
      rawKey: decode(envelope.vaultKey),
    };
  } catch {
    return null;
  }
}

async function migrateToVault(pin, legacyKey, existingCredential) {
  const db = await getDb();
  const oldRecords = await db.getAll("objetos");
  const clearValues = [];
  for (const record of oldRecords) {
    if (record.encrypted) clearValues.push(await decrypt(record, legacyKey));
    else clearValues.push(record);
  }
  const rawVaultKey = crypto.getRandomValues(new Uint8Array(32));
  const vaultKey = await crypto.subtle.importKey(
    "raw",
    rawVaultKey,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
  const wrapping = await newPinWrapping(pin, rawVaultKey);
  const encryptedRecords = await Promise.all(
    clearValues.map(async (value) => ({
      id: value.id,
      encrypted: true,
      ...(await encrypt({ ...value, _syncUpdatedAt: Date.now() }, vaultKey)),
    })),
  );
  const credential = {
    id: "pin",
    version: 3,
    ...wrapping,
    recovery: null,
    createdAt: existingCredential?.createdAt ?? new Date().toISOString(),
  };
  const tx = db.transaction(["priv", "objetos"], "readwrite");
  await tx.objectStore("objetos").clear();
  for (const record of encryptedRecords)
    await tx.objectStore("objetos").put(record);
  await tx.objectStore("priv").put(credential);
  await tx.done;
  notifyVaultChanged();
  return vaultKey;
}

export async function createPinCredential(pin) {
  const rawVaultKey = crypto.getRandomValues(new Uint8Array(32));
  const vaultKey = await crypto.subtle.importKey(
    "raw",
    rawVaultKey,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
  const credential = {
    id: "pin",
    version: 3,
    ...(await newPinWrapping(pin, rawVaultKey)),
    recovery: null,
    createdAt: new Date().toISOString(),
  };
  const db = await getDb();
  const oldRecords = await db.getAll("objetos");
  const plainRecords = oldRecords.filter((record) => !record.encrypted);
  const protectedRecords = await Promise.all(
    plainRecords.map(async (record) => ({
      id: record.id,
      encrypted: true,
      ...(await encrypt({ ...record, _syncUpdatedAt: Date.now() }, vaultKey)),
    })),
  );
  const tx = db.transaction(["priv", "objetos"], "readwrite");
  const objects = tx.objectStore("objetos");
  for (const record of plainRecords) await objects.delete(record.id);
  for (const record of protectedRecords) await objects.put(record);
  await tx.objectStore("priv").put(credential);
  await tx.done;
  notifyVaultChanged();
  return vaultKey;
}

export async function unlockWithPin(pin) {
  const credential = await getObjectById("priv", "pin");
  if (!credential) return null;
  if (credential.version === 3)
    return (await unlockCredential(pin, credential))?.key ?? null;

  // Migrate credentials from the earlier PIN-derived encryption formats.
  if (typeof credential.pin === "string") {
    if (credential.pin !== pin) return null;
    const salt = crypto.getRandomValues(new Uint8Array(16));
    return migrateToVault(pin, await deriveKey(pin, salt), credential);
  }
  if (credential.version === 2 && credential.salt && credential.verifier) {
    const legacyKey = await deriveKey(pin, decode(credential.salt));
    try {
      const verifier = await decrypt(credential.verifier, legacyKey);
      if (verifier.purpose !== "gestiona-pin-check-v1") return null;
      return migrateToVault(pin, legacyKey, credential);
    } catch {
      return null;
    }
  }
  return null;
}

export async function saveEncryptedObject(storeName, value, key) {
  if (!value?.id) throw new Error("El objeto debe tener una propiedad id");
  return addObject(storeName, {
    id: value.id,
    encrypted: true,
    ...(await encrypt({ ...value, _syncUpdatedAt: Date.now() }, key)),
  });
}

export async function getEncryptedObjects(storeName, key) {
  const records = await getAllObjects(storeName);
  const values = [];
  for (const record of records)
    if (record.encrypted) {
      const value = await decrypt(record, key);
      delete value._syncUpdatedAt;
      values.push(value);
    }
  return values;
}

export async function replacePinAndReencryptData(oldPin, newPin) {
  const credential = await getObjectById("priv", "pin");
  if (credential?.version !== 3)
    throw new Error("El formato de la bóveda no es compatible.");
  const pinWrappingKey = await deriveKey(oldPin, decode(credential.pinSalt));
  const rawKey = decode(
    (await decrypt(credential.pinEnvelope, pinWrappingKey)).vaultKey,
  );
  const updated = {
    ...credential,
    ...(await newPinWrapping(newPin, rawKey)),
    createdAt: new Date().toISOString(),
  };
  await addObject("priv", updated);
  return crypto.subtle.importKey("raw", rawKey, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

function normalizeAnswer(answer) {
  return answer.trim().normalize("NFKC").toLocaleLowerCase("es-ES");
}

export async function saveRecoveryQuestion(
  pin,
  questionId,
  answer,
  questionText = "",
) {
  const credential = await getObjectById("priv", "pin");
  if (credential?.version !== 3)
    throw new Error(
      "Primero inicia sesión con el PIN para actualizar el formato de seguridad.",
    );
  const unlocked = await unlockCredential(pin, credential);
  if (!unlocked) throw new Error("El PIN actual no es correcto.");
  const pinWrappingKey = await deriveKey(pin, decode(credential.pinSalt));
  const raw = decode(
    (await decrypt(credential.pinEnvelope, pinWrappingKey)).vaultKey,
  );
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const answerKey = await deriveKey(normalizeAnswer(answer), salt);
  const recovery = {
    questionId,
    questionText,
    salt: encode(salt),
    envelope: await encrypt({ vaultKey: encode(raw) }, answerKey),
  };
  await addObject("priv", { ...credential, recovery });
}

export async function getRecoveryQuestion() {
  const credential = await getObjectById("priv", "pin");
  if (!credential?.recovery?.questionId) return null;
  const standard = recoveryQuestions.find(
    (item) => item.id === credential.recovery.questionId,
  );
  return {
    questionId: credential.recovery.questionId,
    label:
      credential.recovery.questionText ||
      standard?.label ||
      "Pregunta de recuperación",
  };
}

export async function recoverPinWithAnswer(questionId, answer, newPin) {
  const credential = await getObjectById("priv", "pin");
  if (
    credential?.version !== 3 ||
    credential.recovery?.questionId !== questionId
  )
    return null;
  const answerKey = await deriveKey(
    normalizeAnswer(answer),
    decode(credential.recovery.salt),
  );
  try {
    const envelope = await decrypt(credential.recovery.envelope, answerKey);
    const raw = decode(envelope.vaultKey);
    const vaultKey = await crypto.subtle.importKey(
      "raw",
      raw,
      { name: "AES-GCM" },
      false,
      ["encrypt", "decrypt"],
    );
    const updated = {
      ...credential,
      ...(await newPinWrapping(newPin, raw)),
      createdAt: new Date().toISOString(),
    };
    await addObject("priv", updated);
    return vaultKey;
  } catch {
    return null;
  }
}

export async function createEncryptedBackup(vaultKey) {
  const credential = await getObjectById("priv", "pin");
  if (credential?.version !== 3)
    throw new Error(
      "La bóveda necesita iniciar sesión antes de crear un backup.",
    );
  const objects = (await getAllObjects("objetos")).filter(
    (record) => record.encrypted,
  );
  const encryptedPayload = await encrypt({ objects }, vaultKey);
  return JSON.stringify(
    {
      format: "GestionA encrypted backup",
      version: 1,
      credential,
      encryptedPayload,
    },
    null,
    2,
  );
}

export async function importEncryptedBackup(json, pin) {
  const backup = JSON.parse(json);
  if (
    backup?.format !== "GestionA encrypted backup" ||
    backup.version !== 1 ||
    backup.credential?.version !== 3 ||
    typeof backup.encryptedPayload?.ciphertext !== "string" ||
    typeof backup.encryptedPayload?.iv !== "string"
  )
    throw new Error("El archivo no es un backup de GestionA compatible.");
  const unlocked = await unlockCredential(pin, backup.credential);
  if (!unlocked) throw new Error("El PIN no corresponde a este backup.");
  const payload = await decrypt(backup.encryptedPayload, unlocked.key);
  if (
    !Array.isArray(payload.objects) ||
    payload.objects.some(
      (record) =>
        !record?.id ||
        record.encrypted !== true ||
        typeof record.ciphertext !== "string" ||
        typeof record.iv !== "string",
    )
  )
    throw new Error("El backup está incompleto o no es válido.");
  for (const record of payload.objects) await decrypt(record, unlocked.key);

  const db = await getDb();
  const tx = db.transaction(["priv", "objetos"], "readwrite");
  await tx.objectStore("objetos").clear();
  await tx.objectStore("priv").clear();
  for (const record of payload.objects)
    await tx.objectStore("objetos").put(record);
  await tx.objectStore("priv").put(backup.credential);
  await tx.done;
  notifyVaultChanged();
  return unlocked.key;
}

export async function mergeDriveBackup(json, vaultKey) {
  let backup;
  try {
    backup = JSON.parse(json);
  } catch {
    throw new Error("Drive contiene una copia inválida.");
  }
  if (
    backup?.format !== "GestionA encrypted backup" ||
    backup.version !== 1 ||
    typeof backup.encryptedPayload?.ciphertext !== "string"
  )
    throw new Error("Drive contiene una copia que GestionA no reconoce.");

  let remotePayload;
  try {
    remotePayload = await decrypt(backup.encryptedPayload, vaultKey);
  } catch {
    throw new Error(
      "La copia de Drive pertenece a otra bóveda. Puedes restaurarla con su PIN para vincular este dispositivo.",
    );
  }
  if (!Array.isArray(remotePayload.objects))
    throw new Error("La copia de Drive está incompleta.");
  for (const record of remotePayload.objects) await decrypt(record, vaultKey);

  const db = await getDb();
  const localRecords = (await db.getAll("objetos")).filter(
    (record) => record.encrypted,
  );
  const remoteRecords = remotePayload.objects;
  const current = new Map(localRecords.map((record) => [record.id, record]));
  const revisionOf = async (record) => {
    try {
      const value = await decrypt(record, vaultKey);
      const date =
        Number(value._syncUpdatedAt) ||
        Date.parse(value.updatedAt || value.deletedAt || value.createdAt || "");
      return Number.isFinite(date) ? date : 0;
    } catch {
      return 0;
    }
  };
  const localRevisions = new Map(
    await Promise.all(
      localRecords.map(async (record) => [record.id, await revisionOf(record)]),
    ),
  );
  for (const remote of remoteRecords) {
    const local = current.get(remote.id);
    if (
      !local ||
      (await revisionOf(remote)) > (localRevisions.get(remote.id) || 0)
    )
      current.set(remote.id, remote);
  }

  const localCredential = await db.get("priv", "pin");
  const remoteCredentialDate =
    Date.parse(backup.credential?.createdAt || "") || 0;
  const localCredentialDate = Date.parse(localCredential?.createdAt || "") || 0;
  const tx = db.transaction(["objetos", "priv"], "readwrite");
  const store = tx.objectStore("objetos");
  await store.clear();
  for (const record of current.values()) await store.put(record);
  if (
    backup.credential?.version === 3 &&
    remoteCredentialDate > localCredentialDate
  )
    await tx.objectStore("priv").put(backup.credential);
  await tx.done;
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event("gestiona-vault-updated"));
}

export async function deleteEncryptedObject(storeName, id, key) {
  if (!key) return deleteObject(storeName, id);
  return saveEncryptedObject(
    storeName,
    { id, recordType: "deleted", deletedAt: new Date().toISOString() },
    key,
  );
}
