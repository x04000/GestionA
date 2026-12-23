import { useState } from "react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { importEncryptedBackup } from "../libs/idb";

/** Opens an encrypted copy with its PIN and makes it this device's vault. */
export default function RestoreDialog({
  backup,
  replacesData = true,
  onRestored,
  onCancel,
  onClose,
}) {
  const { t } = useI18n();
  const cancel = onCancel ?? onClose;
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const restore = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const key = await importEncryptedBackup(backup, pin);
      onClose();
      onRestored(key);
    } catch (cause) {
      setError(cause.message || t("common.actionError"));
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) cancel();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("restore.title")}</DialogTitle>
          <DialogDescription>
            {t(replacesData ? "restore.replaceWarning" : "restore.description")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={restore} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="restore-pin">{t("restore.pin")}</Label>
            <Input
              id="restore-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={pin}
              onChange={(event) =>
                setPin(event.target.value.replace(/\D/g, ""))
              }
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={cancel}
              disabled={busy}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              variant={replacesData ? "destructive" : "default"}
              disabled={busy || pin.length !== 6}
            >
              {busy
                ? t("common.working")
                : t(replacesData ? "restore.replace" : "restore.open")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
