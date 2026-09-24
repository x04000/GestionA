import { useState } from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { KeyRound, ShieldQuestion } from "lucide-react";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "../../ui/input-otp";
import { recoveryQuestions, saveRecoveryQuestion } from "../libs/idb";

export default function RecoverySettings() {
  const [pin, setPin] = useState("");
  const [questionId, setQuestionId] = useState("");
  const [customQuestion, setCustomQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const save = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (
      pin.length !== 6 ||
      !questionId ||
      answer.trim().length < 3 ||
      (questionId === "custom" && customQuestion.trim().length < 5)
    ) {
      setError(
        "Completa el PIN, una pregunta y una respuesta de al menos 3 caracteres.",
      );
      return;
    }
    try {
      await saveRecoveryQuestion(
        pin,
        questionId,
        answer,
        questionId === "custom" ? customQuestion.trim() : "",
      );
      setPin("");
      setAnswer("");
      setCustomQuestion("");
      setSuccess(
        "Recuperación configurada. Guarda la respuesta en un lugar seguro.",
      );
    } catch (cause) {
      setError(cause.message || "No se pudo configurar la recuperación.");
    }
  };

  return (
    <form
      onSubmit={save}
      className="grid w-full gap-4 rounded-2xl border bg-card p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
          <ShieldQuestion className="size-5" />
        </span>
        <div>
          <h3 className="font-heading font-semibold">Recuperar el PIN</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Crea una clave de recuperación. La respuesta se normaliza y se
            cifra; si la olvidas, no podremos restaurar el PIN ni abrir tus
            datos.
          </p>
        </div>
      </div>
      <div className="grid gap-2">
        <Label>Confirma tu PIN actual</Label>
        <InputOTP
          maxLength={6}
          pattern={REGEXP_ONLY_DIGITS}
          value={pin}
          onChange={setPin}
        >
          <InputOTPGroup>
            {Array.from({ length: 6 }, (_, index) => (
              <InputOTPSlot key={index} index={index} />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </div>
      <div className="grid gap-2">
        <Label>Pregunta</Label>
        <Select value={questionId} onValueChange={setQuestionId}>
          <SelectTrigger>
            <SelectValue placeholder="Elige una pregunta" />
          </SelectTrigger>
          <SelectContent>
            {recoveryQuestions.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {questionId === "custom" && (
        <div className="grid gap-2">
          <Label htmlFor="recovery-custom-question">Tu pregunta</Label>
          <Input
            id="recovery-custom-question"
            value={customQuestion}
            onChange={(event) => setCustomQuestion(event.target.value)}
            placeholder="Escribe una pregunta que recuerdes"
          />
        </div>
      )}
      <div className="grid gap-2">
        <Label htmlFor="recovery-answer">Respuesta</Label>
        <Input
          id="recovery-answer"
          type="password"
          autoComplete="off"
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          placeholder="No se guarda en texto claro"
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
          className="flex items-center gap-2 text-sm text-emerald-600"
        >
          <KeyRound className="size-4" />
          {success}
        </p>
      )}
      <Button type="submit" className="w-fit">
        Guardar método de recuperación
      </Button>
    </form>
  );
}
