import { addObject, deleteObject, getObjectById } from "./idb";

const HANDLE_ID = "linked-file";
const PICKER_TYPES = [
  { description: "GestionA", accept: { "application/json": [".json"] } },
];

export const linkedFileSupported = "showSaveFilePicker" in window;

export const getLinkedFile = async () =>
  (await getObjectById("device", HANDLE_ID))?.handle ?? null;
export const rememberLinkedFile = (handle) =>
  addObject("device", { id: HANDLE_ID, handle });
export const forgetLinkedFile = () => deleteObject("device", HANDLE_ID);

export const createLinkedFile = () =>
  window.showSaveFilePicker({
    suggestedName: "gestiona.json",
    types: PICKER_TYPES,
  });
export const openLinkedFile = async () =>
  (await window.showOpenFilePicker({ types: PICKER_TYPES }))[0];

export const hasFilePermission = async (handle) =>
  (await handle.queryPermission({ mode: "readwrite" })) === "granted";
export const askFilePermission = async (handle) =>
  (await handle.requestPermission({ mode: "readwrite" })) === "granted";

export const linkedFileStorage = (handle) => ({
  read: async () => (await handle.getFile()).text(),
  write: async (contents) => {
    const stream = await handle.createWritable();
    await stream.write(contents);
    await stream.close();
  },
});
