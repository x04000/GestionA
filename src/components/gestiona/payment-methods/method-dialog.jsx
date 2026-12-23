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
import { readSmallImage } from "../libs/files";
import { useVault } from "../libs/vault-context";
import MethodIcon from "./method-icon";
import { methodTypes } from "./method-types";

/** Render it only while open. */
export default function MethodDialog({ method, onClose }) {
  const { t } = useI18n();
  const { save } = useVault();
  const [form, setForm] = useState({
    name: "",
    type: "card",
    color: "#0f766e",
    last4: "",
    logo: "",
    ...method,
  });
  const [error, setError] = useState("");
  const update = (changes) =>
    setForm((current) => ({ ...current, ...changes }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError(t("methods.nameRequired"));
      return;
    }
    if (form.type === "card" && form.last4 && form.last4.length !== 4) {
      setError(t("methods.last4Invalid"));
      return;
    }
    try {
      await save({
        ...form,
        id: method?.id ?? crypto.randomUUID(),
        recordType: "payment-method",
        name: form.name.trim(),
        last4: form.type === "card" ? form.last4 : "",
      });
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
          <DialogTitle>
            {t(method ? "methods.editTitle" : "methods.add")}
          </DialogTitle>
          <DialogDescription>{t("methods.formHint")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="method-name">{t("common.name")}</Label>
            <Input
              id="method-name"
              value={form.name}
              onChange={(event) => update({ name: event.target.value })}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="method-type">{t("methods.type")}</Label>
              <Select
                value={form.type}
                onValueChange={(type) => update({ type })}
              >
                <SelectTrigger id="method-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {methodTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(`methods.types.${type}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {form.type === "card" && (
              <div className="grid gap-2">
                <Label htmlFor="method-last4">{t("methods.last4")}</Label>
                <Input
                  id="method-last4"
                  inputMode="numeric"
                  maxLength={4}
                  value={form.last4}
                  onChange={(event) =>
                    update({ last4: event.target.value.replace(/\D/g, "") })
                  }
                />
              </div>
            )}
          </div>
          <div className="grid grid-cols-[auto_1fr_4rem] items-end gap-3">
            <MethodIcon method={form} className="size-11" />
            <div className="grid gap-2">
              <Label htmlFor="method-logo">{t("common.imageOptional")}</Label>
              <Input
                id="method-logo"
                type="file"
                accept="image/*"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  try {
                    update({ logo: await readSmallImage(file) });
                    setError("");
                  } catch (cause) {
                    setError(cause.message);
                  }
                }}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="method-color">{t("common.color")}</Label>
              <Input
                id="method-color"
                type="color"
                className="p-1"
                value={form.color}
                onChange={(event) => update({ color: event.target.value })}
              />
            </div>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" type="button" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit">{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
