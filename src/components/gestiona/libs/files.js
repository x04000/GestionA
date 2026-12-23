import { translate } from "../../../i18n/core";

export const MAX_BACKUP_BYTES = 100_000_000;

export function downloadText(contents, filename, type) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readBackupFile(file) {
  if (file.size > MAX_BACKUP_BYTES) throw new Error(translate("backup.tooBig"));
  return file.text();
}

export function readSmallImage(file) {
  return new Promise((resolve, reject) => {
    if (file.size > 1_000_000) {
      reject(new Error(translate("common.imageTooBig", { size: 1 })));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(translate("common.imageError")));
    reader.readAsDataURL(file);
  });
}
