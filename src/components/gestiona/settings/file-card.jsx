import { FilePlus, FolderOpen, RefreshCw } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import SettingsSection from "./settings-section";
import SyncStatus from "./sync-status";

export default function FileCard({ file }) {
  const { t } = useI18n();
  return (
    <SettingsSection
      title={t("file.title")}
      description={t("file.description")}
    >
      {!file.supported ? (
        <p className="rounded-xl bg-muted p-3 text-sm">
          {t("file.unsupported")}
        </p>
      ) : file.connected ? (
        <div className="grid gap-4">
          <div>
            <p className="truncate text-sm font-medium">{file.name}</p>
            <SyncStatus sync={file} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={file.authorized ? "outline" : "default"}
              onClick={file.sync}
              disabled={file.syncing}
            >
              <RefreshCw
                aria-hidden="true"
                className={file.syncing ? "animate-spin" : ""}
              />
              {t(file.authorized ? "sync.now" : "sync.resume")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={file.unlink}
              disabled={file.syncing}
            >
              {t("sync.disconnect")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={file.linkNew}>
            <FilePlus aria-hidden="true" />
            {t("file.create")}
          </Button>
          <Button type="button" variant="outline" onClick={file.linkExisting}>
            <FolderOpen aria-hidden="true" />
            {t("file.open")}
          </Button>
        </div>
      )}
      {file.error && (
        <p role="alert" className="text-sm text-destructive">
          {file.error}
        </p>
      )}
    </SettingsSection>
  );
}
