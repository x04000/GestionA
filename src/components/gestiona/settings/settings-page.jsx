import { useState } from "react";
import { Tabs } from "radix-ui";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import { Label } from "../../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { clearOwnKeys } from "../libs/cloud-keys";
import { deleteAllLocalData } from "../libs/idb";
import { useVault } from "../libs/vault-context";
import ConfirmDialog from "../shared/confirm-dialog";
import Credits from "../shared/credits";
import CurrencySelect from "../shared/currency-select";
import LanguageSelect from "../shared/language-select";
import PageHeader from "../shared/page-header";
import ChangePinForm from "./change-pin-form";
import CloudCard from "./cloud-card";
import CopyCard from "./copy-card";
import DriveCard from "./drive-card";
import FileCard from "./file-card";
import PwaInstallCard from "./pwa-install-card";
import RecoverySettings from "./recovery-settings";
import SettingsSection from "./settings-section";

const tabs = ["general", "sync", "security"];
const autoLockMinutes = [0, 1, 5, 15, 30];

function Row({ id, label, help, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t pt-4 first:border-t-0 first:pt-0">
      <div className="min-w-0 flex-1 basis-56">
        <Label htmlFor={id}>{label}</Label>
        {help && <p className="mt-1 text-sm text-muted-foreground">{help}</p>}
      </div>
      {children}
    </div>
  );
}

function GeneralTab() {
  const { t } = useI18n();
  const { preferences, savePreferences } = useVault();
  const [error, setError] = useState(false);
  const change = (changes) =>
    savePreferences(changes)
      .then(() => setError(false))
      .catch(() => setError(true));

  return (
    <>
      <SettingsSection title={t("settings.preferences")}>
        <div className="grid gap-4">
          <Row id="setting-language" label={t("settings.language")}>
            <LanguageSelect id="setting-language" className="w-56" />
          </Row>
          <Row
            id="setting-currency"
            label={t("settings.currency")}
            help={t("settings.currencyHelp")}
          >
            <CurrencySelect
              id="setting-currency"
              value={preferences.currency}
              onChange={(currency) => change({ currency })}
              showNames
              className="w-56"
            />
          </Row>
          <Row
            id="setting-auto-lock"
            label={t("settings.autoLock")}
            help={t("settings.autoLockHelp")}
          >
            <Select
              value={String(preferences.autoLock)}
              onValueChange={(value) => change({ autoLock: Number(value) })}
            >
              <SelectTrigger id="setting-auto-lock" className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {autoLockMinutes.map((minutes) => (
                  <SelectItem key={minutes} value={String(minutes)}>
                    {minutes
                      ? t("settings.minutes", { count: minutes })
                      : t("settings.never")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Row>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {t("common.actionError")}
          </p>
        )}
      </SettingsSection>
      <PwaInstallCard />
      <SettingsSection
        title={t("settings.about")}
        description={t("settings.aboutText")}
      >
        <Credits className="justify-start" />
      </SettingsSection>
    </>
  );
}

export default function SettingsPage({
  intent,
  dropbox,
  drive,
  file,
  encryptionKey,
  onKeyChanged,
  onLocalDataCleared,
}) {
  const { t } = useI18n();
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <>
      <PageHeader title={t("nav.settings")} />
      <Tabs.Root defaultValue={intent?.tab ?? "general"}>
        <Tabs.List
          aria-label={t("nav.settings")}
          className="flex gap-1 border-b"
        >
          {tabs.map((tab) => (
            <Tabs.Trigger
              key={tab}
              value={tab}
              className="-mb-px min-h-11 min-w-0 border-b-2 border-transparent px-3 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:border-primary data-[state=active]:font-medium data-[state=active]:text-foreground"
            >
              {t(`settings.tabs.${tab}`)}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content value="general" className="grid gap-5 pt-5 outline-none">
          <GeneralTab />
        </Tabs.Content>
        <Tabs.Content value="sync" className="grid gap-5 pt-5 outline-none">
          <CloudCard title="Dropbox" service="dropbox" sync={dropbox} />
          <DriveCard drive={drive} />
          <CopyCard encryptionKey={encryptionKey} onKeyChanged={onKeyChanged} />
          <FileCard file={file} />
        </Tabs.Content>
        <Tabs.Content value="security" className="grid gap-5 pt-5 outline-none">
          <p className="max-w-prose text-sm text-muted-foreground">
            {t("auth.privacy")}
          </p>
          <ChangePinForm onKeyChanged={onKeyChanged} />
          <RecoverySettings />
          <SettingsSection
            danger
            title={t("clear.title")}
            description={t("clear.description")}
          >
            <Button
              type="button"
              variant="destructive"
              className="w-fit"
              onClick={() => setConfirmClear(true)}
            >
              {t("clear.action")}
            </Button>
          </SettingsSection>
        </Tabs.Content>
      </Tabs.Root>
      {confirmClear && (
        <ConfirmDialog
          title={t("clear.confirmTitle")}
          description={t("clear.confirmDescription")}
          confirmLabel={t("clear.action")}
          onConfirm={async () => {
            drive.disconnect();
            if (dropbox.connected) await dropbox.disconnect();
            clearOwnKeys();
            await deleteAllLocalData();
            onLocalDataCleared();
          }}
          onClose={() => setConfirmClear(false)}
        />
      )}
    </>
  );
}
