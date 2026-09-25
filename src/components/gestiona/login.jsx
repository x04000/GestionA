import { useState } from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { ArrowLeft, LifeBuoy, LockKeyhole, ShieldCheck } from "lucide-react";
import logo from "../../assets/GestionALogo.png";
import brandBanner from "../../assets/GestionABanner.png";
import { Field } from "../ui/field";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "../ui/input-otp";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  getRecoveryQuestion,
  recoverPinWithAnswer,
  unlockWithPin,
} from "./libs/idb";

function PinCode({ value, onChange, label }) {
  return (
    <Field className="w-full">
      <label className="mb-2 block text-center text-sm font-medium">
        {label}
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

const Login = ({ setAuthed, setDKey }) => {
  const [pin, setPin] = useState("");
  const [mode, setMode] = useState("login");
  const [question, setQuestion] = useState(null);
  const [answer, setAnswer] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const key = await unlockWithPin(pin);
      if (!key) {
        setError("PIN incorrecto");
        return;
      }
      setDKey(key);
      setAuthed(true);
    } catch (cause) {
      console.error(cause);
      setError("No se pudo abrir la bóveda.");
    } finally {
      setBusy(false);
    }
  };

  const beginRecovery = async () => {
    setError("");
    try {
      const recoveryQuestion = await getRecoveryQuestion();
      if (!recoveryQuestion) {
        setError(
          "No hay una pregunta de recuperación configurada para esta bóveda.",
        );
        return;
      }
      setQuestion(recoveryQuestion);
      setMode("recovery");
    } catch {
      setError("No se pudo leer la pregunta de recuperación.");
    }
  };

  const handleRecovery = async (event) => {
    event.preventDefault();
    setError("");
    if (newPin.length !== 6 || confirmPin.length !== 6) {
      setError("El PIN nuevo debe tener 6 dígitos.");
      return;
    }
    if (newPin !== confirmPin) {
      setError("La confirmación no coincide.");
      return;
    }
    setBusy(true);
    try {
      const key = await recoverPinWithAnswer(
        question.questionId,
        answer,
        newPin,
      );
      if (!key) {
        setError("La respuesta no es correcta.");
        return;
      }
      setDKey(key);
      setAuthed(true);
    } catch (cause) {
      console.error(cause);
      setError("No se pudo recuperar la bóveda.");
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
              Todo lo que importa, organizado en un solo lugar.
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Tus suscripciones y compras, siempre bajo control.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-600/30 bg-emerald-500/5 px-3.5 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="size-4" />
            Cifrado local protegido con tu PIN
          </div>
        </section>
        <section className="flex flex-col justify-center px-5 py-8 sm:px-10 lg:px-12">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-7 flex flex-col items-center text-center">
              <div className="mb-6 flex items-center gap-3 lg:hidden">
                <img src={logo} className="size-12 object-contain" alt="" />
                <img
                  src={brandBanner}
                  className="h-auto w-36 object-contain"
                  alt="GestionA"
                />
              </div>
              <div className="mb-4 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <LockKeyhole className="size-5" />
              </div>
              <h2 className="font-heading text-2xl font-semibold tracking-tight">
                {mode === "login"
                  ? "Bienvenido/a de nuevo"
                  : "Recuperar acceso"}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {mode === "login"
                  ? "Introduce tu PIN para continuar."
                  : "Responde a tu pregunta de seguridad."}
              </p>
            </div>
            {mode === "login" ? (
              <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                <PinCode label="PIN de acceso" value={pin} onChange={setPin} />
                {error && (
                  <p
                    role="alert"
                    className="text-center text-sm text-destructive"
                  >
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  className="h-11 w-full rounded-xl"
                  disabled={busy || pin.length !== 6}
                >
                  {busy ? (
                    "Desbloqueando…"
                  ) : (
                    <>
                      <LockKeyhole className="size-4" />
                      Desbloquear
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="mx-auto text-sm text-muted-foreground"
                  onClick={beginRecovery}
                >
                  <LifeBuoy className="size-4" />
                  He olvidado mi PIN
                </Button>
              </form>
            ) : (
              <form
                onSubmit={handleRecovery}
                className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-heading font-semibold">
                    Pregunta de seguridad
                  </h2>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Volver"
                    onClick={() => {
                      setMode("login");
                      setError("");
                    }}
                  >
                    <ArrowLeft />
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  {question?.label}
                </p>
                <Input
                  autoComplete="off"
                  type="password"
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder="Tu respuesta"
                  required
                />
                <PinCode
                  label="Nuevo PIN"
                  value={newPin}
                  onChange={setNewPin}
                />
                <PinCode
                  label="Repite el PIN"
                  value={confirmPin}
                  onChange={setConfirmPin}
                />
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  className="h-11 w-full rounded-xl"
                  disabled={busy}
                >
                  {busy ? "Recuperando…" : "Recuperar y abrir"}
                </Button>
              </form>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};

export default Login;
