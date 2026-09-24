import { useState } from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { KeyRound, ShieldCheck } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "../../ui/input-otp";
import { Button } from "../../ui/button";
import { replacePinAndReencryptData, unlockWithPin } from "../libs/idb";

function PinInput({ label, value, onChange }) {
  return (
    <div className="grid gap-2">
      <label className="text-sm font-medium">{label}</label>
      <InputOTP
        maxLength={6}
        pattern={REGEXP_ONLY_DIGITS}
        value={value}
        onChange={onChange}
      >
        <InputOTPGroup>
          {Array.from({ length: 6 }, (_, index) => (
            <InputOTPSlot key={index} index={index} />
          ))}
        </InputOTPGroup>
      </InputOTP>
    </div>
  );
}

export default function ChangePinForm({ onKeyChanged }) {
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if ([oldPin, newPin, confirmPin].some((pin) => pin.length !== 6)) {
      setError("Cada PIN debe tener 6 dígitos.");
      return;
    }
    if (newPin === oldPin) {
      setError("El nuevo PIN debe ser distinto al actual.");
      return;
    }
    if (newPin !== confirmPin) {
      setError("La confirmación no coincide con el nuevo PIN.");
      return;
    }
    setSaving(true);
    try {
      const verifiedKey = await unlockWithPin(oldPin);
      if (!verifiedKey) {
        setError("El PIN actual no es correcto.");
        return;
      }
      const newKey = await replacePinAndReencryptData(oldPin, newPin);
      onKeyChanged(newKey);
      setOldPin("");
      setNewPin("");
      setConfirmPin("");
      setSuccess(
        "PIN actualizado. La clave de tu bóveda ahora está protegida por el nuevo PIN.",
      );
    } catch (cause) {
      console.error("No se pudo cambiar el PIN", cause);
      setError(
        "No se pudo cambiar el PIN. No se aplicaron los cambios; inténtalo de nuevo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="grid w-full gap-5 rounded-2xl border bg-card p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <KeyRound className="size-5" />
        </span>
        <div>
          <h3 className="font-heading font-semibold">Cambiar PIN</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Confirma el actual para proteger tus datos con el nuevo PIN.
          </p>
        </div>
      </div>
      <PinInput label="PIN actual" value={oldPin} onChange={setOldPin} />
      <div className="grid gap-5 sm:grid-cols-2">
        <PinInput label="Nuevo PIN" value={newPin} onChange={setNewPin} />
        <PinInput
          label="Repite el nuevo PIN"
          value={confirmPin}
          onChange={setConfirmPin}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {success && (
        <p
          role="status"
          className="flex items-start gap-2 text-sm text-emerald-600"
        >
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          {success}
        </p>
      )}
      <Button type="submit" className="w-fit" disabled={saving}>
        {saving ? "Cifrando datos…" : "Actualizar PIN"}
      </Button>
    </form>
  );
}
