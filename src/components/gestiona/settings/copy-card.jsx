import { useRef, useState } from "react";
import { Download, FolderOpen, Send } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import { downloadText, readBackupFile } from "../libs/files";
import { createEncryptedBackup } from "../libs/idb";
import RestoreDialog from "../shared/restore-dialog";
import { localDateKey } from "../subscriptions/billing";
import SettingsSection from "./settings-section";

// Browsers do not allow sharing .json files, but they do allow .txt.
const shareFile = (contents) =>
  new File([contents], `gestiona-${localDateKey()}.txt`, {
    type: "text/plain",
  });
const canShareFiles = Boolean(
  navigator.canShare?.({ files: [shareFile("GestionA")] }),
);

export default function CopyCard({ encryptionKey, onKeyChanged }) {
  const { t } = useI18n();
  const fileInput = useRef(null);
  const [backup, setBackup] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const run = async (action) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (cause) {
      // Closing the share sheet is not an error.
      if (cause.name !== "AbortError") {
        console.error(cause);
        setError(cause.message || t("common.actionError"));
      }
    } finally {
      setBusy(false);
    }
  };
  const download = async () => {
    downloadText(
      await createEncryptedBackup(encryptionKey),
      `gestiona-${localDateKey()}.json`,
      "application/json",
    );
    setNotice(t("backup.downloaded"));
  };
  const share = async () => {
    const file = shareFile(await createEncryptedBackup(encryptionKey));
    await navigator.share({ files: [file], title: "GestionA" });
    setNotice(t("backup.sent"));
  };

  return (
    <SettingsSection
      title={t("backup.title")}
      description={t("backup.description")}
    >
      <div className="flex flex-wrap gap-2">
        {canShareFiles && (
          <Button type="button" disabled={busy} onClick={() => run(share)}>
            <Send aria-hidden="true" />
            {t("backup.send")}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => run(download)}
        >
          <Download aria-hidden="true" />
          {t("backup.download")}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => fileInput.current.click()}
        >
          <FolderOpen aria-hidden="true" />
          {t("backup.openCopy")}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,.txt,application/json,text/plain"
          aria-label={t("backup.openCopy")}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) run(async () => setBackup(await readBackupFile(file)));
          }}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
      {backup && (
        <RestoreDialog
          backup={backup}
          onClose={() => setBackup("")}
          onRestored={(key) => {
            setNotice(t("backup.restored"));
            onKeyChanged(key);
          }}
        />
      )}
    </SettingsSection>
  );
}
