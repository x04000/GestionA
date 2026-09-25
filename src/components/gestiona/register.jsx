import { useState } from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import logo from "../../assets/GestionALogo.png";
import brandBanner from "../../assets/GestionABanner.png";
import { Button } from "../ui/button";
import { Field } from "../ui/field";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "../ui/input-otp";
import { createPinCredential } from "./libs/idb";

function PinCode({ value, onChange }) {
  return (
    <Field className="w-full">
      <label className="mb-2 block text-center text-sm font-medium">
        PIN de acceso
      </label>
      <InputOTP
        autoFocus
        maxLength={6}
        pattern={REGEXP_ONLY_DIGITS}
        value={value}
        onChange={onChange}
        containerClassName="justify-center"
      >
        <InputOTPGroup className="w-full justify-center gap-2">
          {Array.from({ length: 6 }, (_, index) => (
            <InputOTPSlot
              className="size-11 rounded-lg border first:rounded-lg last:rounded-lg sm:size-12"
              key={index}
              index={index}
            />
          ))}
        </InputOTPGroup>
      </InputOTP>
    </Field>
  );
}

const Register = ({ onSuccess }) => {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (pin.length !== 6 || !/^\d{6}$/.test(pin)) {
      setError("Introduce un PIN de 6 dígitos.");
      return;
    }

    setBusy(true);
    try {
      await createPinCredential(pin);
      setSaved(true);
      onSuccess?.();
    } catch (cause) {
      console.error(cause);
      setError("No se pudo guardar el PIN. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-background px-4 py-8 sm:px-6 sm:py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,hsl(var(--primary)/0.06),transparent_58%)]"
      />
      <div className="relative grid w-full max-w-4xl overflow-hidden rounded-3xl border border-border/80 bg-card shadow-xl shadow-foreground/[0.04] lg:min-h-[520px] lg:grid-cols-[1fr_1fr]">
        <section className="relative hidden flex-col items-center justify-center gap-12 border-r border-border/70 bg-muted/30 p-10 text-center xl:gap-14 xl:p-12 lg:flex">
          <div className="flex items-center justify-center gap-4">
            <img
              src={logo}
              className="size-16 object-contain xl:size-[4.5rem]"
              alt=""
            />
            <img
              src={brandBanner}
              className="h-auto w-48 object-contain xl:w-56"
              alt="GestionA"
            />
          </div>
          <div className="max-w-sm">
            <p className="font-heading text-2xl font-medium leading-snug tracking-tight xl:text-[1.7rem]">
              Tu espacio personal empieza aquí.
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Crea tu PIN para proteger tu bóveda local.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-600/30 bg-emerald-500/5 px-3.5 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="size-4" />
            Tus datos cifrados con tu PIN
          </div>
        </section>

        <section className="flex flex-col justify-center px-5 py-8 sm:px-10 lg:px-12">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-8 flex flex-col items-center text-center">
              <div className="mb-6 flex items-center gap-3 lg:hidden">
                <img src={logo} className="size-12 object-contain" alt="" />
                <img
                  src={brandBanner}
                  className="h-auto w-36 object-contain"
                  alt="GestionA"
                />
              </div>
              <div className="mb-4 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <KeyRound className="size-5" />
              </div>
              <h1 className="font-heading text-2xl font-semibold tracking-tight">
                Crea tu PIN
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Elige seis dígitos para proteger tu cuenta.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <PinCode value={pin} onChange={setPin} />
              {error && (
                <p role="alert" className="text-center text-sm text-destructive">
                  {error}
                </p>
              )}
              {saved && (
                <p role="status" className="text-center text-sm text-emerald-600">
                  PIN guardado correctamente.
                </p>
              )}
              <Button
                type="submit"
                className="h-11 w-full rounded-xl"
                disabled={busy || pin.length !== 6}
              >
                <LockKeyhole className="size-4" />
                {busy ? "Creando PIN…" : "Crear PIN"}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                No compartas tu PIN: lo necesitarás para acceder a tus datos.
              </p>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
};

export default Register;
