import { useState } from "react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import { replacePinAndReencryptData, unlockWithPin } from "../libs/idb";
import PinInput from "../shared/pin-input";
import SettingsSection from "./settings-section";

export default function ChangePinForm({ onKeyChanged }) {
  const { t } = useI18n();
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setSaved(false);
    const problem = [oldPin, newPin, confirmPin].some((pin) => pin.length !== 6)
      ? "pin.sixDigits"
      : newPin === oldPin
        ? "pin.sameAsOld"
        : newPin !== confirmPin
          ? "pin.mismatch"
          : "";
    setError(problem && t(problem));
    if (problem) return;
    setSaving(true);
    try {
      if (!(await unlockWithPin(oldPin))) {
        setError(t("pin.wrongCurrent"));
        return;
      }
      onKeyChanged(await replacePinAndReencryptData(oldPin, newPin));
      setOldPin("");
      setNewPin("");
      setConfirmPin("");
      setSaved(true);
    } catch (cause) {
      console.error("No se pudo cambiar el PIN", cause);
      setError(t("pin.saveError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsSection title={t("pin.changeTitle")}>
      <form onSubmit={submit} className="grid gap-5">
        <PinInput
          label={t("pin.current")}
          value={oldPin}
          onChange={setOldPin}
        />
        <PinInput label={t("pin.new")} value={newPin} onChange={setNewPin} />
        <PinInput
          label={t("pin.repeat")}
          value={confirmPin}
          onChange={setConfirmPin}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="text-sm">
            {t("pin.changed")}
          </p>
        )}
        <Button type="submit" className="w-fit" disabled={saving}>
          {saving ? t("common.working") : t("pin.changeTitle")}
        </Button>
      </form>
    </SettingsSection>
  );
}
