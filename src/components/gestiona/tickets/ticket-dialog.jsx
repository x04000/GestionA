import { useState } from "react";
import { Camera, MapPin, Plus } from "lucide-react";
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
import PaymentMethodSelect from "../shared/payment-method-select";
import { localDateKey } from "../subscriptions/billing";
import { listCategories } from "./categories";
import StoreMapPicker from "./store-map-picker";

const MAX_PHOTO_BYTES = 12_000_000;

async function compressImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.78);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function NewCategory({ onCreate, onError }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [color, setColor] = useState("#0f766e");
  const [image, setImage] = useState("");
  return (
    <fieldset className="grid gap-3 rounded-xl border p-4">
      <legend className="px-1 text-sm font-medium">
        {t("tickets.newCategory")}
      </legend>
      <div className="grid grid-cols-[1fr_4rem] gap-3">
        <div className="grid gap-2">
          <Label htmlFor="category-name">{t("common.name")}</Label>
          <Input
            id="category-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="category-color">{t("common.color")}</Label>
          <Input
            id="category-color"
            type="color"
            className="p-1"
            value={color}
            onChange={(event) => setColor(event.target.value)}
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="category-image">{t("common.imageOptional")}</Label>
        <Input
          id="category-image"
          type="file"
          accept="image/*"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            try {
              setImage(await compressImage(file));
            } catch {
              onError(t("common.imageError"));
            }
          }}
        />
      </div>
      <Button
        type="button"
        variant="outline"
        className="w-fit"
        disabled={!name.trim()}
        onClick={() =>
          onCreate({
            id: `category:${crypto.randomUUID()}`,
            recordType: "ticket-category",
            name: name.trim(),
            color,
            image,
          })
        }
      >
        {t("tickets.createCategory")}
      </Button>
    </fieldset>
  );
}

/** Render it only while open. Also edits when it receives a ticket. */
export default function TicketDialog({ ticket: original, onClose }) {
  const { t } = useI18n();
  const { ticketCategories, paymentMethods, preferences, save } = useVault();
  const [ticket, setTicket] = useState(
    () =>
      original ?? {
        name: "",
        amount: "",
        currency: preferences.currency,
        date: localDateKey(),
        categoryId: "cat-other",
        store: "",
        address: "",
        photo: "",
        location: null,
        notes: "",
        paymentMethodId: null,
      },
  );
  const [addingCategory, setAddingCategory] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const update = (changes) =>
    setTicket((current) => ({ ...current, ...changes }));

  const attachPhoto = async (file) => {
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      setError(t("common.imageTooBig", { size: 12 }));
      return;
    }
    try {
      update({ photo: await compressImage(file) });
      setError("");
    } catch {
      setError(t("common.imageError"));
    }
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      setError(t("tickets.locationError"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        update({ location: { lat: coords.latitude, lon: coords.longitude } }),
      () => setError(t("tickets.locationError")),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const createCategory = async (category) => {
    try {
      await save(category);
      update({ categoryId: category.id });
      setAddingCategory(false);
    } catch {
      setError(t("common.actionError"));
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const amount = Number(ticket.amount);
    if (!ticket.photo) {
      setError(t("tickets.photoRequired"));
      return;
    }
    if (!ticket.name.trim() || ticket.amount === "" || !(amount >= 0)) {
      setError(t("tickets.invalid"));
      return;
    }
    setSaving(true);
    try {
      await save({
        ...ticket,
        id: ticket.id ?? crypto.randomUUID(),
        recordType: "ticket",
        name: ticket.name.trim(),
        amount,
        createdAt: ticket.createdAt ?? new Date().toISOString(),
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
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {t(original ? "tickets.editTitle" : "tickets.add")}
          </DialogTitle>
          <DialogDescription>{t("tickets.formHint")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <span className="text-sm font-medium" id="ticket-photo-label">
              {t("tickets.photo")}
            </span>
            <label
              htmlFor="ticket-photo"
              className="flex min-h-36 flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed p-3 text-center text-sm text-muted-foreground hover:bg-muted has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              {ticket.photo ? (
                <>
                  <img
                    src={ticket.photo}
                    alt={t("tickets.photo")}
                    className="max-h-64 w-full object-contain"
                  />
                  <span>{t("tickets.changePhoto")}</span>
                </>
              ) : (
                <>
                  <Camera className="size-6" aria-hidden="true" />
                  <span>{t("tickets.photoHint")}</span>
                </>
              )}
              <input
                id="ticket-photo"
                aria-labelledby="ticket-photo-label"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => attachPhoto(event.target.files?.[0])}
              />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="ticket-name">{t("common.concept")}</Label>
              <Input
                id="ticket-name"
                value={ticket.name}
                onChange={(event) => update({ name: event.target.value })}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ticket-amount">{t("common.price")}</Label>
              <div className="flex gap-2">
                <Input
                  id="ticket-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={ticket.amount}
                  onChange={(event) => update({ amount: event.target.value })}
                  required
                />
                <CurrencySelect
                  value={ticket.currency}
                  onChange={(currency) => update({ currency })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ticket-date">{t("common.date")}</Label>
              <Input
                id="ticket-date"
                type="date"
                value={ticket.date}
                onChange={(event) => update({ date: event.target.value })}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ticket-category">{t("common.category")}</Label>
              <div className="flex gap-2">
                <Select
                  value={ticket.categoryId}
                  // Radix reports "" while a category just created is not listed yet.
                  onValueChange={(categoryId) =>
                    categoryId && update({ categoryId })
                  }
                >
                  <SelectTrigger id="ticket-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="overflow-y-auto">
                    {listCategories(t, ticketCategories).map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={t("tickets.newCategory")}
                  aria-expanded={addingCategory}
                  onClick={() => setAddingCategory((value) => !value)}
                >
                  <Plus aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
          {addingCategory && (
            <NewCategory onCreate={createCategory} onError={setError} />
          )}
          <PaymentMethodSelect
            id="ticket-method"
            methods={paymentMethods}
            value={ticket.paymentMethodId}
            onChange={(paymentMethodId) => update({ paymentMethodId })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="ticket-store">{t("tickets.storeOptional")}</Label>
              <Input
                id="ticket-store"
                value={ticket.store}
                onChange={(event) => update({ store: event.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ticket-address">
                {t("tickets.addressOptional")}
              </Label>
              <Input
                id="ticket-address"
                value={ticket.address}
                onChange={(event) => update({ address: event.target.value })}
              />
            </div>
          </div>
          {ticket.location ? (
            <div className="grid gap-2">
              <StoreMapPicker
                location={ticket.location}
                onChange={(location) => update({ location })}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-fit"
                onClick={() => update({ location: null })}
              >
                {t("tickets.removeLocation")}
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="w-fit"
              onClick={locateMe}
            >
              <MapPin aria-hidden="true" />
              {t("tickets.addLocation")}
            </Button>
          )}
          <div className="grid gap-2">
            <Label htmlFor="ticket-notes">{t("common.notesOptional")}</Label>
            <Input
              id="ticket-notes"
              value={ticket.notes}
              onChange={(event) => update({ notes: event.target.value })}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              type="button"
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
      </DialogContent>
    </Dialog>
  );
}
