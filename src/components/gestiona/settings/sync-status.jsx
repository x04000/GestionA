import { useI18n } from "../../../i18n/use-i18n";

export default function SyncStatus({ sync }) {
  const { t, date } = useI18n();
  // Older versions stored the date already formatted.
  const last = new Date(sync.lastSync);
  const when = Number.isNaN(last.getTime())
    ? sync.lastSync
    : date(last, { dateStyle: "short", timeStyle: "short" });
  return (
    <div className="text-sm">
      <p role="status">
        {sync.syncing
          ? t("sync.syncing")
          : !sync.authorized
            ? t("sync.paused")
            : sync.pending
              ? t("sync.pending")
              : t("sync.upToDate")}
      </p>
      {when && (
        <p className="text-muted-foreground">{t("sync.last", { when })}</p>
      )}
    </div>
  );
}
