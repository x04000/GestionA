import { useState } from "react";
import { Languages } from "lucide-react";
import { languages } from "../../../i18n/core";
import { useI18n } from "../../../i18n/use-i18n";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";

export default function LanguageSelect({ id, className = "w-44" }) {
  const { t, lang, setLanguage } = useI18n();
  const [failed, setFailed] = useState(false);

  const change = async (code) => {
    try {
      await setLanguage(code);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  return (
    <div>
      <Select value={lang} onValueChange={change}>
        <SelectTrigger
          id={id}
          className={className}
          aria-label={t("settings.language")}
        >
          <Languages className="size-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">
            <SelectValue />
          </span>
        </SelectTrigger>
        <SelectContent className="overflow-y-auto">
          {languages.map((language) => (
            <SelectItem
              key={language.code}
              value={language.code}
              lang={language.code}
            >
              {language.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {t("settings.languageError")}
        </p>
      )}
    </div>
  );
}
