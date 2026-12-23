import { useState } from "react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { useVault } from "../libs/vault-context";
import CurrencySelect from "../shared/currency-select";
import { localDateKey } from "./billing";

/** Render it only while open. */
export default function ManualChargeDialog({ onClose }) {
  const { t } = useI18n();
  const { subscriptions, preferences, save } = useVault();
  const [form, setForm] = useState({
    subscriptionId: "none",
    name: "",
    amount: "",
    currency: preferences.currency,
    date: localDateKey(),
    paymentMethodId: null,
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const update = (changes) =>
    setForm((current) => ({ ...current, ...changes }));

  const link = (subscriptionId) => {
    const item = subscriptions.find(({ id }) => id === subscriptionId);
    update({
      subscriptionId,
      paymentMethodId: item?.paymentMethodId ?? null,
      ...(item && {
        name: item.name,
        amount: String(item.price),
        currency: item.currency,
      }),
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    const amount = Number(form.amount);
    if (!form.name.trim() || !(amount > 0)) {
      setError(t("chart.invalid"));
      return;
    }
    if (!form.date || form.date > localDateKey()) {
      setError(t("chart.futureDate"));
      return;
    }
    setSaving(true);
    try {
      await save({
        id: `charge:manual:${crypto.randomUUID()}`,
        recordType: "charge",
        subscriptionId:
          form.subscriptionId === "none" ? null : form.subscriptionId,
        subscriptionName: form.name.trim(),
        paymentMethodId: form.paymentMethodId,
        amount,
        currency: form.currency,
        date: form.date,
        status: "paid",
        manual: true,
      });
      onClose();
    } catch (cause) {
      console.error(cause);
      setError(t("common.actionError"));
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("chart.add")}</DialogTitle>
          <DialogDescription>{t("chart.addDescription")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          {subscriptions.length > 0 && (
            <div className="grid gap-2">
              <Label htmlFor="charge-subscription">{t("chart.link")}</Label>
              <Select value={form.subscriptionId} onValueChange={link}>
                <SelectTrigger id="charge-subscription">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="overflow-y-auto">
                  <SelectItem value="none">{t("common.unassigned")}</SelectItem>
                  {subscriptions.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="charge-name">{t("common.concept")}</Label>
            <Input
              id="charge-name"
              value={form.name}
              onChange={(event) => update({ name: event.target.value })}
              maxLength={100}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="charge-amount">{t("common.price")}</Label>
              <div className="flex gap-2">
                <Input
                  id="charge-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  value={form.amount}
                  onChange={(event) => update({ amount: event.target.value })}
                  required
                />
                <CurrencySelect
                  value={form.currency}
                  onChange={(currency) => update({ currency })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="charge-date">{t("common.date")}</Label>
              <Input
                id="charge-date"
                type="date"
                max={localDateKey()}
                value={form.date}
                onChange={(event) => update({ date: event.target.value })}
                required
              />
            </div>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={onClose}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? t("common.working") : t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
