import { useI18n } from "../../../i18n/use-i18n";
import { Label } from "../../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";

export default function PaymentMethodSelect({ id, methods, value, onChange }) {
  const { t } = useI18n();
  if (!methods.length) return null;
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{t("methods.one")}</Label>
      <Select
        value={methods.some((method) => method.id === value) ? value : "none"}
        onValueChange={(next) => onChange(next === "none" ? null : next)}
      >
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">{t("common.unassigned")}</SelectItem>
          {methods.map((method) => (
            <SelectItem key={method.id} value={method.id}>
              {method.name}
              {method.last4 ? ` ···· ${method.last4}` : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
