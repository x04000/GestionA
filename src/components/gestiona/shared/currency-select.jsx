import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { useI18n } from "../../../i18n/use-i18n";
import { currencies } from "../libs/vault-context";

export default function CurrencySelect({
  id,
  value,
  onChange,
  showNames = false,
  className = "w-24 shrink-0",
}) {
  const { t, locale } = useI18n();
  const names = new Intl.DisplayNames(locale, { type: "currency" });
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        id={id}
        className={className}
        aria-label={t("common.currency")}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="overflow-y-auto">
        {currencies.map((code) => (
          <SelectItem key={code} value={code}>
            {showNames ? `${code} · ${names.of(code)}` : code}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
