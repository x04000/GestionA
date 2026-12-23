import { useState } from "react";
import { useI18n } from "../../i18n/use-i18n";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import {
  getRecoveryQuestion,
  recoverPinWithAnswer,
  unlockWithPin,
} from "./libs/idb";
import AuthLayout from "./shared/auth-layout";
import PinInput from "./shared/pin-input";

function RecoveryForm({ question, onUnlocked, onBack }) {
  const { t } = useI18n();
  const [answer, setAnswer] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const recover = async (event) => {
    event.preventDefault();
    setError("");
    if (newPin.length !== 6) {
      setError(t("pin.sixDigits"));
      return;
    }
    if (newPin !== confirmPin) {
      setError(t("pin.mismatch"));
      return;
    }
    setBusy(true);
    const key = await recoverPinWithAnswer(
      question.questionId,
      answer,
      newPin,
    ).catch(() => null);
    setBusy(false);
    if (key) onUnlocked(key);
    else setError(t("recovery.wrongAnswer"));
  };

  return (
    <form onSubmit={recover} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="recovery-answer">
          {question.questionText ||
            t(`recovery.questions.${question.questionId}`)}
        </Label>
        <Input
          id="recovery-answer"
          autoComplete="off"
          type="password"
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          required
        />
      </div>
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
      <Button type="submit" size="lg" disabled={busy}>
        {busy ? t("common.working") : t("recovery.submit")}
      </Button>
      <Button type="button" variant="ghost" onClick={onBack}>
        {t("common.back")}
      </Button>
    </form>
  );
}

export default function Login({ onUnlocked }) {
  const { t } = useI18n();
  const [pin, setPin] = useState("");
  const [question, setQuestion] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const unlock = async (value) => {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const key = await unlockWithPin(value);
      if (key) {
        onUnlocked(key);
        return;
      }
      setError(t("pin.wrong"));
      setPin("");
    } catch (cause) {
      console.error(cause);
      setError(t("vault.error"));
    }
    setBusy(false);
  };

  const beginRecovery = async () => {
    setError("");
    const saved = await getRecoveryQuestion().catch(() => null);
    if (saved) setQuestion(saved);
    else setError(t("recovery.notConfigured"));
  };

  if (question)
    return (
      <AuthLayout
        title={t("recovery.accessTitle")}
        description={t("recovery.accessDescription")}
      >
        <RecoveryForm
          question={question}
          onUnlocked={onUnlocked}
          onBack={() => setQuestion(null)}
        />
      </AuthLayout>
    );

  return (
    <AuthLayout title={t("login.title")} description={t("login.description")}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          unlock(pin);
        }}
        className="grid gap-5"
      >
        <PinInput
          label={t("pin.label")}
          value={pin}
          onChange={setPin}
          onComplete={unlock}
          autoFocus
          centered
        />
        {error && (
          <p role="alert" className="text-center text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={busy || pin.length !== 6}>
          {busy ? t("login.unlocking") : t("login.unlock")}
        </Button>
        <Button type="button" variant="ghost" onClick={beginRecovery}>
          {t("login.forgot")}
        </Button>
      </form>
    </AuthLayout>
  );
}
