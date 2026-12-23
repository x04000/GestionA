import { useState } from "react";
import { ArrowLeft } from "lucide-react";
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
import { readSmallImage } from "../libs/files";
import { useVault } from "../libs/vault-context";
import CurrencySelect from "../shared/currency-select";
import PaymentMethodSelect from "../shared/payment-method-select";
import { localDateKey } from "./billing";
import BrandLogo from "./brand-logo";
import { categoryLabels, cycles, subscriptionCatalog } from "./catalog";

const emptyForm = (currency) => ({
  name: "",
  price: "",
  currency,
  cycle: "monthly",
  customInterval: 2,
  customUnit: "months",
  nextCharge: localDateKey(),
  color: "#0f766e",
  category: "Otra",
  notes: "",
  icon: "custom",
  trial: false,
});

function Catalog({ onChoose }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const custom = subscriptionCatalog.find((item) => item.id === "custom");
  const services = subscriptionCatalog.filter(
    (item) => item !== custom && item.name.toLowerCase().includes(needle),
  );
  return (
    <div className="grid gap-4">
      <Input
        type="search"
        placeholder={t("subs.searchService")}
        aria-label={t("subs.searchService")}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <ul className="grid max-h-[50dvh] grid-cols-2 gap-2 overflow-y-auto p-0.5 sm:grid-cols-3">
        {[custom, ...services].map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() =>
                onChoose(
                  item === custom ? { ...item, name: query.trim() } : item,
                )
              }
              className="flex min-h-14 w-full items-center gap-2 rounded-xl border p-2 text-left text-sm font-medium transition-colors outline-none hover:border-primary hover:bg-muted active:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BrandLogo subscription={item} className="size-8" />
              <span className="min-w-0 break-words">
                {item.name || t("subs.customService")}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Render it only while open. */
export default function SubscriptionDialog({
  subscription,
  paymentMethods,
  onSave,
  onClose,
}) {
  const { t } = useI18n();
  const { preferences } = useVault();
  const [form, setForm] = useState(
    () =>
      subscription && {
        ...emptyForm(preferences.currency),
        ...subscription,
        price: String(subscription.price),
      },
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const update = (changes) =>
    setForm((current) => ({ ...current, ...changes }));

  const submit = async (event) => {
    event.preventDefault();
    const price = Number(form.price);
    if (!form.name.trim() || !(price > 0) || !form.nextCharge) {
      setError(t("subs.invalid"));
      return;
    }
    setSaving(true);
    try {
      await onSave({
        ...form,
        id: subscription?.id ?? crypto.randomUUID(),
        name: form.name.trim(),
        price,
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
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {t(subscription ? "subs.editTitle" : "subs.add")}
          </DialogTitle>
          <DialogDescription>
            {t(form ? "subs.formHint" : "subs.catalogHint")}
          </DialogDescription>
        </DialogHeader>
        {!form ? (
          <Catalog
            onChoose={({ id, name, color, category }) =>
              setForm({
                ...emptyForm(preferences.currency),
                name,
                color,
                category,
                icon: id,
              })
            }
          />
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            {!subscription && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-ml-2 w-fit"
                onClick={() => {
                  setForm(null);
                  setError("");
                }}
              >
                <ArrowLeft aria-hidden="true" />
                {t("subs.backToCatalog")}
              </Button>
            )}
            <div className="grid gap-2">
              <Label htmlFor="subscription-name">{t("common.name")}</Label>
              <Input
                id="subscription-name"
                value={form.name}
                onChange={(event) => update({ name: event.target.value })}
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="subscription-price">{t("common.price")}</Label>
                <div className="flex gap-2">
                  <Input
                    id="subscription-price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    value={form.price}
                    onChange={(event) => update({ price: event.target.value })}
                    required
                  />
                  <CurrencySelect
                    value={form.currency}
                    onChange={(currency) => update({ currency })}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="subscription-cycle">{t("subs.cycle")}</Label>
                <Select
                  value={form.cycle}
                  onValueChange={(cycle) => update({ cycle })}
                >
                  <SelectTrigger id="subscription-cycle">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {cycles.map((cycle) => (
                      <SelectItem key={cycle} value={cycle}>
                        {t(`cycles.${cycle}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {form.cycle === "custom" && (
              <div className="grid gap-2">
                <Label htmlFor="subscription-interval">
                  {t("subs.repeatEvery")}
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="subscription-interval"
                    type="number"
                    min="1"
                    max="120"
                    value={form.customInterval}
                    onChange={(event) =>
                      update({ customInterval: Number(event.target.value) })
                    }
                  />
                  <Select
                    value={form.customUnit}
                    onValueChange={(customUnit) => update({ customUnit })}
                  >
                    <SelectTrigger aria-label={t("subs.repeatEvery")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["weeks", "months", "years"].map((unit) => (
                        <SelectItem key={unit} value={unit}>
                          {t(`cycles.units.${unit}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid content-start gap-2">
                <Label htmlFor="subscription-date">
                  {t(form.trial ? "subs.firstCharge" : "subs.nextCharge")}
                </Label>
                <Input
                  id="subscription-date"
                  type="date"
                  value={form.nextCharge}
                  onChange={(event) =>
                    update({ nextCharge: event.target.value })
                  }
                  required
                />
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={form.trial}
                    onChange={(event) =>
                      update({ trial: event.target.checked })
                    }
                  />
                  {t("subs.trial")}
                </label>
              </div>
              <div className="grid content-start gap-2">
                <Label htmlFor="subscription-category">
                  {t("common.category")}
                </Label>
                <Select
                  value={
                    form.category in categoryLabels ? form.category : "Otra"
                  }
                  onValueChange={(category) => update({ category })}
                >
                  <SelectTrigger id="subscription-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="overflow-y-auto">
                    {Object.entries(categoryLabels).map(([value, key]) => (
                      <SelectItem key={value} value={value}>
                        {t(`categories.${key}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <PaymentMethodSelect
              id="subscription-method"
              methods={paymentMethods}
              value={form.paymentMethodId}
              onChange={(paymentMethodId) => update({ paymentMethodId })}
            />
            <div className="grid gap-2">
              <Label htmlFor="subscription-notes">
                {t("common.notesOptional")}
              </Label>
              <Input
                id="subscription-notes"
                value={form.notes}
                onChange={(event) => update({ notes: event.target.value })}
              />
            </div>
            {(form.icon === "custom" || form.image) && (
              <div className="grid grid-cols-[1fr_5rem] gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="subscription-image">
                    {t("common.imageOptional")}
                  </Label>
                  <Input
                    id="subscription-image"
                    type="file"
                    accept="image/*"
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      try {
                        update({ image: await readSmallImage(file) });
                        setError("");
                      } catch (cause) {
                        setError(cause.message);
                      }
                    }}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="subscription-color">
                    {t("common.color")}
                  </Label>
                  <Input
                    id="subscription-color"
                    type="color"
                    className="p-1"
                    value={form.color}
                    onChange={(event) => update({ color: event.target.value })}
                  />
                </div>
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={saving}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? t("common.working") : t("common.save")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
