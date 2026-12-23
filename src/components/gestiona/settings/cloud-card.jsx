import { useState } from "react";
import { CircleHelp, Cloud, RefreshCw } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import CloudGuide from "../shared/cloud-guide";
import ConfirmDialog from "../shared/confirm-dialog";
import SettingsSection from "./settings-section";
import SyncStatus from "./sync-status";

/** `service` is also the group of its texts in the locale files. */
export default function CloudCard({ title, service, sync }) {
  const { t } = useI18n();
  const [showGuide, setShowGuide] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <SettingsSection title={title} description={t(`${service}.description`)}>
      {sync.connected ? (
        <div className="grid gap-4">
          <div>
            {sync.profile?.email && (
              <p className="truncate text-sm font-medium">
                {sync.profile.email}
              </p>
            )}
            <SyncStatus sync={sync} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={sync.authorized ? "outline" : "default"}
              onClick={sync.sync}
              disabled={sync.syncing || !sync.online || !sync.available}
            >
              <RefreshCw
                aria-hidden="true"
                className={sync.syncing ? "animate-spin" : ""}
              />
              {t(sync.authorized ? "sync.now" : "sync.resume")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={sync.disconnect}
              disabled={sync.syncing}
            >
              {t("sync.disconnect")}
            </Button>
            {sync.authorized && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => setConfirmDelete(true)}
                disabled={sync.syncing || !sync.online}
              >
                {t(`${service}.deleteCopy`)}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={() =>
              sync.available ? sync.connect() : setShowGuide(true)
            }
          >
            <Cloud aria-hidden="true" />
            {t(`${service}.connect`)}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowGuide(true)}
          >
            <CircleHelp aria-hidden="true" />
            {t("guide.button")}
          </Button>
        </div>
      )}
      {!sync.online && sync.connected && (
        <p className="text-sm text-muted-foreground">{t("sync.offline")}</p>
      )}
      {sync.error && (
        <p role="alert" className="text-sm text-destructive">
          {sync.error}
        </p>
      )}
      {showGuide && (
        <CloudGuide
          service={service}
          ownKey={sync.ownKey}
          onSave={sync.connectWithKey}
          onRemove={sync.removeKey}
          onClose={() => setShowGuide(false)}
        />
      )}
      {confirmDelete && (
        <ConfirmDialog
          title={t(`${service}.deleteTitle`)}
          description={t("drive.deleteDescription")}
          confirmLabel={t(`${service}.deleteCopy`)}
          onConfirm={sync.deleteRemoteVault}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </SettingsSection>
  );
}
