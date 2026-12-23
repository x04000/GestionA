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
import { useVault } from "../libs/vault-context";

export default function BudgetDialog({ onClose }) {
  const { t } = useI18n();
  const { preferences, savePreferences } = useVault();
  const [amount, setAmount] = useState(String(preferences.budget || ""));
  const [error, setError] = useState("");

  const save = async (budget) => {
    try {
      await savePreferences({ budget });
      onClose();
    } catch (cause) {
      console.error(cause);
      setError(t("common.actionError"));
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("budget.title")}</DialogTitle>
          <DialogDescription>{t("budget.description")}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            save(Number(amount));
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="budget-amount">
              {t("budget.amount", { currency: preferences.currency })}
            </Label>
            <Input
              id="budget-amount"
              type="number"
              min="1"
              step="0.01"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            {preferences.budget > 0 && (
              <Button type="button" variant="outline" onClick={() => save(0)}>
                {t("budget.remove")}
              </Button>
            )}
            <Button type="submit">{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
