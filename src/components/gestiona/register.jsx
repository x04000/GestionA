import { useEffect, useRef, useState } from "react";
import { CircleHelp, Cloud, FolderOpen } from "lucide-react";
import { currencyForLocale, translate } from "../../i18n/core";
import { useI18n } from "../../i18n/use-i18n";
import { Button } from "../ui/button";
import { getCloudKey, getOwnKey, setOwnKey } from "./libs/cloud-keys";
import {
  downloadDriveFile,
  DRIVE_CONNECTED_KEY,
  findDriveFile,
  loadGoogleIdentity,
  requestToken,
} from "./libs/drive";
import {
  downloadDropboxVault,
  finishDropboxLogin,
  hasDropboxSession,
  startDropboxLogin,
} from "./libs/dropbox";
import { readBackupFile } from "./libs/files";
import { createPinCredential, saveEncryptedObject } from "./libs/idb";
import { defaultPreferences, PREFERENCES_ID } from "./libs/vault-context";
import AuthLayout from "./shared/auth-layout";
import CloudGuide from "./shared/cloud-guide";
import PinInput from "./shared/pin-input";
import RestoreDialog from "./shared/restore-dialog";

function ExistingVault({ onUnlocked }) {
  const { t } = useI18n();
  const fileInput = useRef(null);
  const [backup, setBackup] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [guide, setGuide] = useState("");

  const fetchBackup = async (load, fromDrive) => {
    setBusy(true);
    setError("");
    try {
      setBackup({ contents: await load(), fromDrive });
    } catch (cause) {
      setError(cause.message || t("common.actionError"));
    } finally {
      setBusy(false);
    }
  };

  // Back from Dropbox: open the copy, or explain that there is none yet.
  useEffect(() => {
    let cancelled = false;
    const resume = async () => {
      const login = await finishDropboxLogin();
      if (!(await hasDropboxSession())) return { error: login.error };
      return { contents: await downloadDropboxVault() };
    };
    resume()
      .catch((cause) =>
        cause.code === "not-found"
          ? { notice: translate("dropbox.firstDevice") }
          : { error: cause.message },
      )
      .then((result) => {
        if (cancelled) return;
        if (result.contents)
          setBackup({ contents: result.contents, fromDrive: false });
        setNotice(result.notice ?? "");
        setError(result.error ?? "");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Google opens a popup, so its script has to be ready before the click.
  useEffect(() => {
    if (guide === "drive") loadGoogleIdentity().catch(() => {});
  }, [guide]);

  const fromDrive = () =>
    fetchBackup(async () => {
      const token = await requestToken(getCloudKey("drive"));
      const file = await findDriveFile(token);
      if (!file) throw new Error(t("drive.noVault"));
      return downloadDriveFile(token, file.id);
    }, true);
  const services = [
    { id: "dropbox", label: "register.fromDropbox", open: startDropboxLogin },
    { id: "drive", label: "register.fromDrive", open: fromDrive },
  ];

  return (
    <section
      aria-labelledby="existing-vault"
      className="grid gap-3 border-t pt-6"
    >
      <div>
        <h2 id="existing-vault" className="font-heading font-semibold">
          {t("register.existingTitle")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("register.existingDescription")}
        </p>
      </div>
      <div className="grid gap-2">
        {services.map(({ id, label, open }) => (
          <div key={id} className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="grow"
              disabled={busy}
              onPointerEnter={() => {
                if (id === "drive") loadGoogleIdentity().catch(() => {});
              }}
              onClick={() => (getCloudKey(id) ? open() : setGuide(id))}
            >
              <Cloud aria-hidden="true" />
              {t(label)}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              aria-label={`${t("guide.button")}: ${t(label)}`}
              onClick={() => setGuide(id)}
            >
              <CircleHelp aria-hidden="true" />
              {t("guide.button")}
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="lg"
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
            if (file) fetchBackup(() => readBackupFile(file), false);
          }}
        />
      </div>
      {notice && (
        <p role="status" className="rounded-xl bg-muted p-3 text-sm">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {guide && (
        <CloudGuide
          service={guide}
          ownKey={getOwnKey(guide)}
          onSave={(key) => {
            setOwnKey(guide, key);
            services.find((service) => service.id === guide).open();
          }}
          onRemove={() => setOwnKey(guide, "")}
          onClose={() => setGuide("")}
        />
      )}
      {backup && (
        <RestoreDialog
          backup={backup.contents}
          replacesData={false}
          onClose={() => setBackup(null)}
          onRestored={(key) => {
            if (backup.fromDrive)
              localStorage.setItem(DRIVE_CONNECTED_KEY, "true");
            onUnlocked(key);
          }}
        />
      )}
    </section>
  );
}

export default function Register({ onUnlocked }) {
  const { t, locale } = useI18n();
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const create = async (event) => {
    event.preventDefault();
    setError("");
    if (pin.length !== 6) {
      setError(t("pin.sixDigits"));
      return;
    }
    if (pin !== confirmPin) {
      setError(t("pin.mismatch"));
      setConfirmPin("");
      return;
    }
    setBusy(true);
    try {
      const key = await createPinCredential(pin);
      const currency = currencyForLocale(locale);
      if (currency !== defaultPreferences.currency)
        await saveEncryptedObject(
          "gestiona",
          {
            ...defaultPreferences,
            id: PREFERENCES_ID,
            recordType: "app-setting",
            currency,
          },
          key,
        );
      onUnlocked(key);
    } catch (cause) {
      console.error(cause);
      setError(t("pin.saveError"));
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title={t("register.title")}
      description={t("register.description")}
    >
      <form onSubmit={create} className="grid gap-5">
        <PinInput
          label={t("pin.label")}
          value={pin}
          onChange={setPin}
          autoFocus
          centered
        />
        <PinInput
          label={t("pin.repeat")}
          value={confirmPin}
          onChange={setConfirmPin}
          centered
        />
        {error && (
          <p role="alert" className="text-center text-sm text-destructive">
            {error}
          </p>
        )}
        <Button
          type="submit"
          size="lg"
          disabled={busy || pin.length !== 6 || confirmPin.length !== 6}
        >
          {busy ? t("common.working") : t("register.submit")}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {t("register.warning")}
        </p>
      </form>
      <ExistingVault onUnlocked={onUnlocked} />
    </AuthLayout>
  );
}
