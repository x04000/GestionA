import { openDB } from 'idb';

const DB_NAME = 'gestiona-idb';
const DB_VERSION = 2;
const DEFAULT_STORE = 'objetos';
const STORES = ['objetos', 'priv'];

export async function getDb() {
    return openDB(DB_NAME, DB_VERSION, {
        upgrade(db) {
            STORES.forEach((storeName) => {
                if (!db.objectStoreNames.contains(storeName)) {
                    db.createObjectStore(storeName, { keyPath: 'id' });
                }
            });
        },
    });
}

export async function addObject(storeName = DEFAULT_STORE, value) {
    if (!value || !value.id) {
        throw new Error('El objeto debe tener una propiedad id');
    }

    const db = await getDb();
    return db.put(storeName, value);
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
    if (!value || !value.id) {
        throw new Error('El objeto debe tener una propiedad id');
    }

    const db = await getDb();
    return db.put(storeName, value);
}

export async function deleteObject(storeName = DEFAULT_STORE, id) {
    const db = await getDb();
    return db.delete(storeName, id);
}

export async function deleteAllObjects(storeName = DEFAULT_STORE) {
    const db = await getDb();
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    await store.clear();
    return tx.done;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const PIN_ITERATIONS = 310000;

const encode = (bytes) => btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
const decode = (value) => Uint8Array.from(atob(value), (character) => character.charCodeAt(0));

async function deriveKey(pin, salt) {
    const material = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: PIN_ITERATIONS, hash: 'SHA-256' },
        material,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
    );
}

async function encrypt(value, key) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify(value)));
    return { iv: encode(iv), ciphertext: encode(new Uint8Array(ciphertext)) };
}

async function decrypt(record, key) {
    const cleartext = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: decode(record.iv) }, key, decode(record.ciphertext),
    );
    return JSON.parse(decoder.decode(cleartext));
}

export async function createPinCredential(pin) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey(pin, salt);
    const verifier = await encrypt({ purpose: 'gestiona-pin-check-v1' }, key);
    await addObject('priv', {
        id: 'pin', version: 2, salt: encode(salt), verifier,
        createdAt: new Date().toISOString(),
    });
    return key;
}

export async function unlockWithPin(pin) {
    const credential = await getObjectById('priv', 'pin');
    if (!credential) return null;

    // Compatibilidad: convierte el PIN antiguo en texto claro tras validarlo.
    if (typeof credential.pin === 'string') {
        if (credential.pin !== pin) return null;
        return createPinCredential(pin);
    }

    if (credential.version !== 2 || !credential.salt || !credential.verifier) return null;
    const key = await deriveKey(pin, decode(credential.salt));
    try {
        const check = await decrypt(credential.verifier, key);
        return check.purpose === 'gestiona-pin-check-v1' ? key : null;
    } catch {
        return null;
    }
}

export async function saveEncryptedObject(storeName, value, key) {
    if (!value?.id) throw new Error('El objeto debe tener una propiedad id');
    return addObject(storeName, { id: value.id, encrypted: true, ...(await encrypt(value, key)) });
}

export async function getEncryptedObjects(storeName, key) {
    const records = await getAllObjects(storeName);
    const values = [];
    for (const record of records) {
        if (record.encrypted) values.push(await decrypt(record, key));
    }
    return values;
}

export async function replacePinAndReencryptData(oldKey, newPin) {
    const subscriptions = await getEncryptedObjects('objetos', oldKey);
    const newSalt = crypto.getRandomValues(new Uint8Array(16));
    const newKey = await deriveKey(newPin, newSalt);
    const newVerifier = await encrypt({ purpose: 'gestiona-pin-check-v1' }, newKey);
    const encryptedSubscriptions = await Promise.all(subscriptions.map(async (subscription) => ({
        id: subscription.id,
        encrypted: true,
        ...(await encrypt(subscription, newKey)),
    })));

    const db = await getDb();
    const transaction = db.transaction(['priv', 'objetos'], 'readwrite');
    const privateStore = transaction.objectStore('priv');
    const objectStore = transaction.objectStore('objetos');
    for (const record of await objectStore.getAll()) {
        if (record.encrypted) await objectStore.delete(record.id);
    }
    for (const record of encryptedSubscriptions) await objectStore.put(record);
    await privateStore.put({
        id: 'pin', version: 2, salt: encode(newSalt), verifier: newVerifier,
        createdAt: new Date().toISOString(),
    });
    await transaction.done;
    return newKey;
}

export async function deleteEncryptedObject(storeName, id) {
    return deleteObject(storeName, id);
}
