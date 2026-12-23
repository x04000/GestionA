import { useState } from "react";
import { useI18n } from "../../../i18n/use-i18n";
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
import { recoveryQuestions, saveRecoveryQuestion } from "../libs/idb";
import PinInput from "../shared/pin-input";
import SettingsSection from "./settings-section";

export default function RecoverySettings() {
  const { t } = useI18n();
  const [pin, setPin] = useState("");
  const [questionId, setQuestionId] = useState("");
  const [customQuestion, setCustomQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    setError("");
    setSaved(false);
    if (
      pin.length !== 6 ||
      !questionId ||
      answer.trim().length < 3 ||
      (questionId === "custom" && customQuestion.trim().length < 5)
    ) {
      setError(t("recovery.incomplete"));
      return;
    }
    setSaving(true);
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
      setSaved(true);
    } catch (cause) {
      setError(cause.message || t("common.actionError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsSection
      title={t("recovery.title")}
      description={t("recovery.description")}
    >
      <form onSubmit={save} className="grid max-w-md gap-4">
        <PinInput label={t("pin.current")} value={pin} onChange={setPin} />
        <div className="grid gap-2">
          <Label htmlFor="recovery-question">{t("recovery.question")}</Label>
          <Select value={questionId} onValueChange={setQuestionId}>
            <SelectTrigger id="recovery-question">
              <SelectValue placeholder={t("recovery.choose")} />
            </SelectTrigger>
            <SelectContent>
              {recoveryQuestions.map((id) => (
                <SelectItem key={id} value={id}>
                  {t(`recovery.questions.${id}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {questionId === "custom" && (
          <div className="grid gap-2">
            <Label htmlFor="recovery-custom-question">
              {t("recovery.customQuestion")}
            </Label>
            <Input
              id="recovery-custom-question"
              value={customQuestion}
              onChange={(event) => setCustomQuestion(event.target.value)}
            />
          </div>
        )}
        <div className="grid gap-2">
          <Label htmlFor="recovery-answer">{t("recovery.answer")}</Label>
          <Input
            id="recovery-answer"
            type="password"
            autoComplete="off"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="text-sm">
            {t("recovery.saved")}
          </p>
        )}
        <Button type="submit" className="w-fit" disabled={saving}>
          {saving ? t("common.working") : t("recovery.save")}
        </Button>
      </form>
    </SettingsSection>
  );
}
