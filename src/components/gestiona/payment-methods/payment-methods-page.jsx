import { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  Building2,
  CreditCard,
  Ellipsis,
  Plus,
  Wallet,
  WalletCards,
} from "lucide-react";
import { Button } from "../../ui/button";
import { Card } from "../../ui/card";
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
import {
  deleteEncryptedObject,
  getEncryptedObjects,
  saveEncryptedObject,
} from "../libs/idb";
import { billingDatesInMonth } from "../subscriptions/billing";
import { formatMoney } from "../subscriptions/format";

const icons = {
  card: CreditCard,
  bank: Building2,
  wallet: Wallet,
  cash: Banknote,
  other: Ellipsis,
};
const types = [
  { value: "card", label: "Tarjeta" },
  { value: "bank", label: "Banco" },
  { value: "wallet", label: "Billetera digital" },
  { value: "cash", label: "Efectivo" },
  { value: "other", label: "Otro" },
];
const today = new Date();
const axisMoney = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });

function PaymentMethodDialog({ open, onOpenChange, onSave, method }) {
  const blank = useMemo(
    () => ({ name: "", type: "card", color: "#2563eb", last4: "", logo: "" }),
    [],
  );
  const [form, setForm] = useState(() =>
    method ? { ...blank, ...method, last4: method.last4 || "" } : blank,
  );
  const [error, setError] = useState("");
  const currentForm = open
    ? form
    : method
      ? { ...blank, ...method, last4: method.last4 || "" }
      : form;
  const update = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Escribe un nombre para identificar el método.");
      return;
    }
    if (form.last4 && !/^\d{4}$/.test(form.last4)) {
      setError("Los últimos dígitos deben ser cuatro números.");
      return;
    }
    try {
      await onSave({
        ...form,
        id: method?.id || crypto.randomUUID(),
        recordType: "payment-method",
        name: form.name.trim(),
        last4: form.type === "card" ? form.last4 : "",
      });
      onOpenChange(false);
    } catch {
      setError("No se pudo guardar el método de pago cifrado.");
    }
  };
  const Icon = icons[currentForm.type] || Ellipsis;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {method ? "Editar método de pago" : "Añadir método de pago"}
          </DialogTitle>
          <DialogDescription>
            Guarda solo una etiqueta para identificarlo. No introduzcas números
            de tarjeta completos ni credenciales bancarias.
          </DialogDescription>
        </DialogHeader>
        <form id="payment-method-form" onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="method-name">Nombre</Label>
            <Input
              id="method-name"
              placeholder="Ej. Visa personal"
              value={currentForm.name}
              onChange={(event) => update("name", event.target.value)}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Tipo</Label>
              <Select
                value={currentForm.type}
                onValueChange={(value) => update("type", value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {types.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="method-color">Color</Label>
              <Input
                id="method-color"
                type="color"
                className="h-9 p-1"
                value={currentForm.color}
                onChange={(event) => update("color", event.target.value)}
              />
            </div>
          </div>
          {currentForm.type === "card" && (
            <div className="grid gap-2">
              <Label htmlFor="method-last4">
                Últimos 4 dígitos{" "}
                <span className="font-normal text-muted-foreground">
                  (opcional)
                </span>
              </Label>
              <Input
                id="method-last4"
                inputMode="numeric"
                maxLength={4}
                placeholder="1234"
                value={currentForm.last4}
                onChange={(event) =>
                  update(
                    "last4",
                    event.target.value.replace(/\D/g, "").slice(0, 4),
                  )
                }
              />
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="method-logo">
              Logo o imagen{" "}
              <span className="font-normal text-muted-foreground">
                (opcional)
              </span>
            </Label>
            <Input
              id="method-logo"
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
                reader.onload = () => update("logo", reader.result);
                reader.readAsDataURL(file);
              }}
            />
            {currentForm.logo ? (
              <img
                src={currentForm.logo}
                alt="Vista previa"
                className="size-12 rounded-xl object-cover"
              />
            ) : (
              <span
                className="flex size-12 items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: currentForm.color }}
              >
                <Icon className="size-6" />
              </span>
            )}
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </form>
        <DialogFooter>
          <Button
            variant="outline"
            type="button"
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="submit" form="payment-method-form">
            Guardar método
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MethodChart({ method, tickets, subscriptions }) {
  const [selectedBar, setSelectedBar] = useState(null);
  const months = useMemo(
    () =>
      Array.from({ length: 6 }, (_, index) => {
        const date = new Date(today.getFullYear(), today.getMonth() + index, 1);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        const spent = tickets
          .filter(
            (ticket) =>
              ticket.paymentMethodId === method.id &&
              ticket.currency === "EUR" &&
              ticket.date?.slice(0, 7) === key,
          )
          .reduce((sum, ticket) => sum + Number(ticket.amount || 0), 0);
        const expected = subscriptions
          .filter(
            (subscription) =>
              subscription.paymentMethodId === method.id &&
              subscription.currency === "EUR",
          )
          .reduce(
            (sum, subscription) =>
              sum +
              billingDatesInMonth(
                subscription,
                date.getFullYear(),
                date.getMonth(),
              ).filter((chargeDate) => index > 0 || chargeDate >= today)
                .length *
                Number(subscription.price || 0),
            0,
          );
        return {
          label: date.toLocaleDateString("es-ES", { month: "short" }),
          spent,
          expected,
        };
      }),
    [method.id, tickets, subscriptions],
  );
  const max = Math.max(
    1,
    ...months.flatMap((month) => [month.spent, month.expected]),
  );
  const totalSpent = tickets
    .filter(
      (ticket) =>
        ticket.paymentMethodId === method.id && ticket.currency === "EUR",
    )
    .reduce((sum, ticket) => sum + Number(ticket.amount || 0), 0);
  const thisMonth = months[0]?.expected || 0;
  const chartWidth = 540;
  const chartHeight = 190;
  const baseline = 150;
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="gap-1 p-4">
          <p className="text-sm text-muted-foreground">
            Registrado en tickets · EUR
          </p>
          <p className="font-heading text-2xl font-semibold">
            {formatMoney(totalSpent)}
          </p>
        </Card>
        <Card className="gap-1 p-4">
          <p className="text-sm text-muted-foreground">
            Suscripciones previstas este mes
          </p>
          <p className="font-heading text-2xl font-semibold">
            {formatMoney(thisMonth)}
          </p>
        </Card>
      </div>
      <Card className="gap-3 p-4">
        <div>
          <h3 className="font-heading font-semibold">Historial y previsión</h3>
          <p className="text-xs text-muted-foreground">
            Gastos de tickets anotados y próximos cobros recurrentes, en EUR.
          </p>
        </div>
        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="min-w-[460px] w-full"
            role="img"
            aria-label="Gráfica de tickets registrados y suscripciones previstas por mes"
          >
            {[0, 1, 2, 3].map((line) => {
              const y = 18 + line * 44;
              return (
                <g key={line}>
                  <line
                    x1="35"
                    x2="525"
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    className="text-border"
                    strokeDasharray="3 5"
                  />
                  <text
                    x="28"
                    y={y + 4}
                    textAnchor="end"
                    fontSize="9"
                    fill="currentColor"
                    className="text-muted-foreground"
                  >
                    {`€${axisMoney.format((max * (3 - line)) / 3)}`}
                  </text>
                </g>
              );
            })}
            {months.map((month, index) => {
              const x = 58 + index * 82;
              const h1 = (month.spent / max) * 126;
              const h2 = (month.expected / max) * 126;
              return (
                <g key={`${month.label}-${index}`}>
                  <rect
                    x={x}
                    y={baseline - h1}
                    width="22"
                    height={Math.max(1, h1)}
                    rx="5"
                    fill="var(--chart-1)"
                    role="button"
                    tabIndex="0"
                    aria-label={`${month.label}: tickets registrados ${formatMoney(month.spent)}. Pulsa para ver el importe.`}
                    className="cursor-pointer outline-none focus-visible:stroke-foreground focus-visible:stroke-2"
                    onClick={() => setSelectedBar({ month: month.label, label: "Tickets registrados", amount: month.spent, index, kind: "spent" })}
                    onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedBar({ month: month.label, label: "Tickets registrados", amount: month.spent, index, kind: "spent" }); } }}
                  ><title>{`${month.label}: tickets registrados ${formatMoney(month.spent)}`}</title></rect>
                  <rect
                    x={x + 26}
                    y={baseline - h2}
                    width="22"
                    height={Math.max(1, h2)}
                    rx="5"
                    fill="var(--chart-2)"
                    opacity=".82"
                    role="button"
                    tabIndex="0"
                    aria-label={`${month.label}: suscripciones previstas ${formatMoney(month.expected)}. Pulsa para ver el importe.`}
                    className="cursor-pointer outline-none focus-visible:stroke-foreground focus-visible:stroke-2"
                    onClick={() => setSelectedBar({ month: month.label, label: "Suscripciones previstas", amount: month.expected, index, kind: "expected" })}
                    onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedBar({ month: month.label, label: "Suscripciones previstas", amount: month.expected, index, kind: "expected" }); } }}
                  ><title>{`${month.label}: suscripciones previstas ${formatMoney(month.expected)}`}</title></rect>
                  <text
                    x={x + 24}
                    y="174"
                    textAnchor="middle"
                    fontSize="10"
                    fill="currentColor"
                    className="text-muted-foreground"
                  >
                    {month.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        {selectedBar && <div role="status" className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 px-3 py-2 text-sm"><span><span className="font-medium">{selectedBar.month}</span><span className="text-muted-foreground"> · {selectedBar.label}</span></span><span className="font-heading font-semibold tabular-nums">{formatMoney(selectedBar.amount)}</span></div>}
        {/* <p className="-mt-2 text-right text-[11px] text-muted-foreground">Toca una barra para consultar el importe.</p> */}
        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <i className="size-2.5 rounded-sm bg-chart-1" />
            Tickets registrados
          </span>
          <span className="inline-flex items-center gap-2">
            <i className="size-2.5 rounded-sm bg-chart-2" />
            Suscripciones previstas
          </span>
        </div>
      </Card>
    </div>
  );
}

export default function PaymentMethodsPage({ encryptionKey }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const refresh = async () => {
    const values = await getEncryptedObjects("objetos", encryptionKey);
    setRecords(
      values.filter(
        (item) =>
          ["payment-method", "ticket", "charge"].includes(item.recordType) ||
          (!item.recordType &&
            typeof item.name === "string" &&
            typeof item.nextCharge === "string"),
      ),
    );
    setLoading(false);
  };
  useEffect(() => {
    let cancelled = false;
    const load = () =>
      getEncryptedObjects("objetos", encryptionKey)
        .then((values) => {
          if (!cancelled) {
            setRecords(
              values.filter(
                (item) =>
                  ["payment-method", "ticket", "charge"].includes(
                    item.recordType,
                  ) ||
                  (!item.recordType &&
                    typeof item.name === "string" &&
                    typeof item.nextCharge === "string"),
              ),
            );
            setLoading(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setError("No se pudieron descifrar los datos.");
            setLoading(false);
          }
        });
    load();
    window.addEventListener("gestiona-vault-updated", load);
    return () => {
      cancelled = true;
      window.removeEventListener("gestiona-vault-updated", load);
    };
  }, [encryptionKey]);
  const methods = records.filter(
    (item) => item.recordType === "payment-method",
  );
  const tickets = records.filter((item) => item.recordType === "ticket");
  const subscriptions = records.filter(
    (item) =>
      item.recordType !== "payment-method" &&
      item.recordType !== "ticket" &&
      item.recordType !== "ticket-category" &&
      item.recordType !== "charge" &&
      typeof item.nextCharge === "string" &&
      Number.isFinite(Number(item.price)),
  );
  const save = async (method) => {
    await saveEncryptedObject("objetos", method, encryptionKey);
    await refresh();
  };
  const remove = async (method) => {
    if (
      !window.confirm(
        `¿Eliminar “${method.name}”? Se quitará su vínculo de suscripciones y tickets.`,
      )
    )
      return;
    try {
      const all = await getEncryptedObjects("objetos", encryptionKey);
      await deleteEncryptedObject("objetos", method.id, encryptionKey);
      await Promise.all(
        all
          .filter((item) => item.paymentMethodId === method.id)
          .map((item) =>
            saveEncryptedObject(
              "objetos",
              { ...item, paymentMethodId: null },
              encryptionKey,
            ),
          ),
      );
      setSelected(null);
      await refresh();
    } catch {
      setError("No se pudo eliminar el método.");
    }
  };
  const openEdit = (method) => {
    setEditing(method);
    setDialog(false);
    requestAnimationFrame(() => setDialog(true));
  };
  const Icon = selected ? icons[selected.type] || Ellipsis : WalletCards;
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-5 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            Organiza desde dónde se cobran tus suscripciones y compras.
          </p>
          <h2 className="mt-1 font-heading text-2xl font-semibold tracking-tight">
            Métodos de pago
          </h2>
        </div>
        <Button
          className="gap-2"
          onClick={() => {
            setEditing(null);
            setDialog(true);
          }}
        >
          <Plus className="size-4" />
          Añadir método
        </Button>
      </div>
      <div className="flex items-start gap-2 rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground">
        <WalletCards className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          Son etiquetas privadas para organizar tus gastos. No conectan con el
          banco ni guardan credenciales o números completos.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {loading ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Cargando métodos cifrados…
        </p>
      ) : methods.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {methods.map((method) => {
            const MethodIcon = icons[method.type] || Ellipsis;
            const linked = subscriptions.filter(
              (item) => item.paymentMethodId === method.id,
            ).length;
            return (
              <Card key={method.id} className="overflow-hidden p-0">
                <button
                  type="button"
                  onClick={() => setSelected(method)}
                  className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-muted/40"
                >
                  <span
                    className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl text-white"
                    style={{ backgroundColor: method.color || "#2563eb" }}
                  >
                    {method.logo ? (
                      <img
                        src={method.logo}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <MethodIcon className="size-6" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-heading font-semibold">
                      {method.name}
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                      {types.find((type) => type.value === method.type)
                        ?.label || "Otro"}
                      {method.last4 ? ` ···· ${method.last4}` : ""}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {linked}{" "}
                      {linked === 1
                        ? "suscripción vinculada"
                        : "suscripciones vinculadas"}
                    </span>
                  </span>
                </button>
                <div className="flex justify-end gap-2 border-t px-3 py-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEdit(method)}
                  >
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => remove(method)}
                  >
                    Eliminar
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="flex flex-col items-center border-dashed p-10 text-center">
          <CreditCard className="size-8 text-muted-foreground" />
          <h3 className="mt-3 font-heading font-semibold">
            No has añadido métodos
          </h3>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Es opcional. Si añades alguno, podrás asignarlo a tus suscripciones
            y tickets para consultar los gastos.
          </p>
          <Button
            className="mt-4"
            variant="outline"
            onClick={() => {
              setEditing(null);
              setDialog(true);
            }}
          >
            <Plus className="mr-2 size-4" />
            Añadir primer método
          </Button>
        </Card>
      )}
      <PaymentMethodDialog
        open={dialog}
        onOpenChange={setDialog}
        method={editing}
        onSave={save}
      />
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <span
                className="flex size-10 items-center justify-center overflow-hidden rounded-xl text-white"
                style={{ backgroundColor: selected?.color || "#2563eb" }}
              >
                {selected?.logo ? (
                  <img
                    src={selected.logo}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : (
                  <Icon className="size-5" />
                )}
              </span>
              {selected?.name}
              {selected?.last4 ? ` ···· ${selected.last4}` : ""}
            </DialogTitle>
            <DialogDescription>
              Resumen privado basado en tus tickets y las renovaciones
              registradas.
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <>
              <MethodChart
                method={selected}
                tickets={tickets}
                subscriptions={subscriptions}
              />
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)}>
                  Cerrar
                </Button>
                <Button
                  onClick={() => {
                    const method = selected;
                    setSelected(null);
                    openEdit(method);
                  }}
                >
                  Editar método
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
