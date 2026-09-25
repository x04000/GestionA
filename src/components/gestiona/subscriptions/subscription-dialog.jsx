import { useState } from "react";
import { CalendarDays, Check, Search, Sparkles } from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { subscriptionCatalog } from "./catalog";
import BrandLogo from "./brand-logo";

const today = () => new Date().toISOString().slice(0, 10);
const createEmptyForm = () => ({
  name: "",
  price: "",
  currency: "EUR",
  cycle: "monthly",
  customInterval: 2,
  customUnit: "months",
  nextCharge: today(),
  color: "#6366f1",
  category: "Otra",
  notes: "",
  icon: "custom",
});

const formForSubscription = (subscription) =>
  subscription
    ? {
        ...createEmptyForm(),
        ...subscription,
        price: String(subscription.price),
      }
    : createEmptyForm();

function fromTemplate(template) {
  return {
    ...createEmptyForm(),
    name: template.name === "Personalizada" ? "" : template.name,
    color: template.color,
    category: template.category,
    icon: template.id,
    logo: template.logo,
  };
}

export default function SubscriptionDialog({
  open,
  onOpenChange,
  onSave,
  subscription,
  paymentMethods = [],
}) {
  const [step, setStep] = useState(subscription ? "details" : "catalog");
  const [form, setForm] = useState(() => formForSubscription(subscription));
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  const handleOpenChange = (nextOpen) => {
    if (nextOpen) {
      setStep(subscription ? "details" : "catalog");
      setForm(formForSubscription(subscription));
      setError("");
      setQuery("");
    }
    onOpenChange(nextOpen);
  };

  const chooseTemplate = (template) => {
    setForm(fromTemplate(template));
    setStep("details");
  };

  const update = (field, value) =>
    setForm((current) => ({ ...current, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    const price = Number(form.price);
    if (
      !form.name.trim() ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !form.nextCharge
    ) {
      setError(
        "Indica un nombre, un precio válido y la próxima fecha de cobro.",
      );
      return;
    }
    try {
      await onSave({
        ...form,
        id: subscription?.id ?? crypto.randomUUID(),
        name: form.name.trim(),
        price,
      });
      onOpenChange(false);
    } catch {
      setError(
        "No se pudo guardar la suscripción. Comprueba el almacenamiento del navegador.",
      );
    }
  };

  const templates = subscriptionCatalog.filter((item) =>
    item.name.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {subscription
              ? "Editar suscripción"
              : step === "catalog"
                ? "Añade una suscripción"
                : "Configura tu suscripción"}
          </DialogTitle>
          <DialogDescription>
            {step === "catalog"
              ? "Elige un servicio conocido o crea uno personalizado."
              : "GestionA guardará estos datos cifrados en este dispositivo."}
          </DialogDescription>
        </DialogHeader>

        {step === "catalog" ? (
          <div className="flex flex-col gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Buscar servicio…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div className="grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
              {templates.map((template) => {
                const Icon = template.icon;
                return (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => chooseTemplate(template)}
                    className="flex min-h-24 flex-col items-start justify-between rounded-xl border p-3 text-left transition-colors hover:-translate-y-0.5 hover:bg-accent hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {template.domain ? (
                      <BrandLogo subscription={template} className="size-9" />
                    ) : template.logo ? (
                      <img
                        src={template.logo}
                        alt=""
                        className="size-9 rounded-xl bg-white p-1 object-contain"
                      />
                    ) : (
                      <span
                        className="flex size-9 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: template.color }}
                      >
                        <Icon className="size-5" />
                      </span>
                    )}
                    <span className="text-sm font-medium">{template.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <form
            id="subscription-form"
            onSubmit={submit}
            className="flex flex-col gap-4"
          >
            {!subscription && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-fit -ml-3"
                onClick={() => setStep("catalog")}
              >
                ← Volver al catálogo
              </Button>
            )}
            <div className="grid gap-4 sm:grid-cols-[1fr_110px]">
              <div className="grid gap-2">
                <Label htmlFor="subscription-name">Nombre</Label>
                <Input
                  id="subscription-name"
                  placeholder="Ej. Netflix"
                  value={form.name}
                  onChange={(event) => update("name", event.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="subscription-color">Color</Label>
                <Input
                  id="subscription-color"
                  type="color"
                  className="h-9 p-1"
                  value={form.color}
                  onChange={(event) => update("color", event.target.value)}
                />
              </div>
            </div>
            {(form.icon === "custom" || form.image) && (
              <div className="grid gap-2">
                <Label htmlFor="subscription-image">
                  Imagen o logo (opcional)
                </Label>
                <Input
                  id="subscription-image"
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    if (file.size > 1_000_000) {
                      setError("La imagen debe pesar menos de 1 MB.");
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => update("image", reader.result);
                    reader.readAsDataURL(file);
                  }}
                />
                {form.image && (
                  <img
                    src={form.image}
                    alt="Vista previa del logo"
                    className="size-12 rounded-lg object-cover"
                  />
                )}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="subscription-price">Precio</Label>
                <div className="flex gap-2">
                  <Input
                    id="subscription-price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="9,99"
                    value={form.price}
                    onChange={(event) => update("price", event.target.value)}
                    required
                  />
                  <Select
                    value={form.currency}
                    onValueChange={(value) => update("currency", value)}
                  >
                    <SelectTrigger className="w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="EUR">EUR €</SelectItem>
                      <SelectItem value="USD">USD $</SelectItem>
                      <SelectItem value="GBP">GBP £</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Periodicidad</Label>
                <Select
                  value={form.cycle}
                  onValueChange={(value) => update("cycle", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekly">Semanal</SelectItem>
                    <SelectItem value="monthly">Mensual</SelectItem>
                    <SelectItem value="quarterly">Cada 3 meses</SelectItem>
                    <SelectItem value="semiannual">Cada 6 meses</SelectItem>
                    <SelectItem value="yearly">Anual</SelectItem>
                    <SelectItem value="custom">Personalizado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {form.cycle === "custom" && (
              <div className="grid gap-2">
                <Label>Repetir cada</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min="1"
                    max="120"
                    value={form.customInterval ?? 2}
                    onChange={(event) =>
                      update("customInterval", Number(event.target.value))
                    }
                    aria-label="Intervalo personalizado"
                  />
                  <Select
                    value={form.customUnit ?? "months"}
                    onValueChange={(value) => update("customUnit", value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weeks">Semanas</SelectItem>
                      <SelectItem value="months">Meses</SelectItem>
                      <SelectItem value="years">Años</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="subscription-date" className="gap-2">
                <CalendarDays className="size-4" /> Próximo cobro
              </Label>
              <Input
                id="subscription-date"
                type="date"
                value={form.nextCharge}
                onChange={(event) => update("nextCharge", event.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label>
                Método de pago{" "}
                <span className="font-normal text-muted-foreground">
                  (opcional)
                </span>
              </Label>
              <Select
                value={form.paymentMethodId || "none"}
                onValueChange={(value) =>
                  update("paymentMethodId", value === "none" ? null : value)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sin asignar" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin asignar</SelectItem>
                  {paymentMethods.map((method) => (
                    <SelectItem key={method.id} value={method.id}>
                      {method.name}
                      {method.last4 ? ` ···· ${method.last4}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="subscription-notes">
                Notas{" "}
                <span className="font-normal text-muted-foreground">
                  (opcional)
                </span>
              </Label>
              <Input
                id="subscription-notes"
                placeholder="Por ejemplo, cuenta familiar"
                value={form.notes}
                onChange={(event) => update("notes", event.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </form>
        )}
        {step === "details" && (
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" form="subscription-form" className="gap-2">
              <Check className="size-4" />
              {subscription ? "Guardar cambios" : "Guardar suscripción"}
            </Button>
          </DialogFooter>
        )}
        {step === "catalog" && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Sparkles className="size-3.5" /> Siempre puedes ajustar el icono,
            color y precio después.
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
