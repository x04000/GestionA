import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  Plus,
  Trash2,
} from "lucide-react";
import { Label } from "../../ui/label";
import { Input } from "../../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { Button } from "../../ui/button";
import { Card } from "../../ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../../ui/alert-dialog";
import {
  deleteEncryptedObject,
  getEncryptedObjects,
  saveEncryptedObject,
} from "../libs/idb";

const periods = [
  { value: 1, label: "1 mes" },
  { value: 3, label: "3 meses" },
  { value: 6, label: "6 meses" },
  { value: 12, label: "1 año" },
];
const formatter = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const keyOf = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
const monthLabel = (date) =>
  new Intl.DateTimeFormat("es-ES", { month: "short" }).format(date);
const localDateString = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const emptyManualCharge = () => ({
  subscriptionId: "none",
  name: "",
  amount: "",
  currency: "EUR",
  date: localDateString(new Date()),
  paymentMethodId: null,
});

function Line({ points, color, fillId, dashed = false, dots = false, series, selectedPoint, onSelect }) {
  const path = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const area = `${path} L ${points.at(-1)?.x ?? 0} 180 L ${points[0]?.x ?? 0} 180 Z`;
  return (
    <g>
      {!dashed && <path d={area} fill={`url(#${fillId})`} />}
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={dashed ? "6 6" : undefined}
      />
      {dots &&
        points.map((point, index) => (
          <circle
            key={index}
            cx={point.x}
            cy={point.y}
            r={selectedPoint?.series === series && keyOf(selectedPoint.date) === keyOf(point.date) ? "7" : "5"}
            fill="var(--card)"
            stroke={color}
            strokeWidth={selectedPoint?.series === series && keyOf(selectedPoint.date) === keyOf(point.date) ? "4" : "3"}
            role="button"
            tabIndex="0"
            aria-label={`${monthLabel(point.date)} ${series}: ${formatter.format(point.value)}. Pulsa para ver el detalle.`}
            className="cursor-pointer outline-none focus-visible:stroke-[5]"
            onClick={(event) => {
              event.stopPropagation();
              onSelect({ ...point, series });
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                onSelect({ ...point, series });
              }
            }}
          >
            <title>{`${monthLabel(point.date)}: ${formatter.format(point.value)}`}</title>
          </circle>
        ))}
    </g>
  );
}

export default function SpendingChart({
  encryptionKey,
  refreshKey,
  subscriptions = [],
}) {
  const [period, setPeriod] = useState(6);
  const [charges, setCharges] = useState([]);
  const [chargeToDelete, setChargeToDelete] = useState(null);
  const [deletingCharge, setDeletingCharge] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [manualDialogOpen, setManualDialogOpen] = useState(false);
  const [manualCharge, setManualCharge] = useState(emptyManualCharge);
  const [savingManualCharge, setSavingManualCharge] = useState(false);
  const [manualChargeError, setManualChargeError] = useState("");
  const chartAreaRef = useRef(null);
  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();

  useEffect(() => {
    if (!selectedPoint) return undefined;
    const dismissOnOutsideClick = (event) => {
      if (!chartAreaRef.current?.contains(event.target)) setSelectedPoint(null);
    };
    document.addEventListener("pointerdown", dismissOnOutsideClick);
    return () =>
      document.removeEventListener("pointerdown", dismissOnOutsideClick);
  }, [selectedPoint]);

  useEffect(() => {
    let cancelled = false;
    const refresh = () =>
      getEncryptedObjects("objetos", encryptionKey)
        .then((records) => {
          if (!cancelled)
            setCharges(
              records.filter((record) => record.recordType === "charge"),
            );
        })
        .catch((error) =>
          console.error("No se pudo cargar el historial cifrado", error),
        );
    refresh();
    window.addEventListener("gestiona-vault-updated", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("gestiona-vault-updated", refresh);
    };
  }, [encryptionKey, refreshKey]);

  const chart = useMemo(() => {
    const currentMonths = Array.from(
      { length: period },
      (_, index) => new Date(year, month - period + 1 + index, 1),
    );
    const previousMonths = currentMonths.map(
      (date) => new Date(date.getFullYear(), date.getMonth() - period, 1),
    );
    const points = (dates) =>
      dates.map((date) => {
        const matches = charges.filter(
          (item) =>
            item.currency === "EUR" && item.date.startsWith(keyOf(date)),
        );
        return {
          date,
          value: matches.reduce((sum, item) => sum + Number(item.amount), 0),
          has: matches.length > 0,
        };
      });
    const current = points(currentMonths);
    const previous = points(previousMonths);
    const max = Math.max(
      1,
      ...current.map((point) => point.value),
      ...previous.map((point) => point.value),
    );
    const place = (items) =>
      items.map((point, index) => ({
        ...point,
        x: 64 + index * (280 / Math.max(items.length - 1, 1)),
        y: 168 - (point.value / max) * 142,
      }));
    const currentTotal = current.reduce((sum, point) => sum + point.value, 0);
    const previousTotal = previous.reduce((sum, point) => sum + point.value, 0);
    return {
      current: place(current),
      previous: place(previous),
      scaleMax: max,
      currentTotal,
      previousTotal,
      difference: currentTotal - previousTotal,
      months: currentMonths,
      hasCurrent: current.some((point) => point.has),
      hasPrevious: previous.some((point) => point.has),
    };
  }, [charges, period, month, year]);

  const delta = chart.previousTotal
    ? (chart.difference / chart.previousTotal) * 100
    : 0;
  const canCompare = chart.hasCurrent && chart.hasPrevious;
  const tooltipWidth = 150;
  const tooltipX = selectedPoint
    ? selectedPoint.x + 12 + tooltipWidth <= 356
      ? selectedPoint.x + 12
      : selectedPoint.x - tooltipWidth - 12
    : 0;
  const tooltipY = selectedPoint
    ? selectedPoint.y < 65
      ? selectedPoint.y + 12
      : selectedPoint.y - 52
    : 0;
  const selectPoint = (point) =>
    setSelectedPoint((current) =>
      current?.series === point.series &&
      keyOf(current.date) === keyOf(point.date)
        ? null
        : point,
    );
  const updateManualSubscription = (subscriptionId) => {
    const selected = subscriptions.find((item) => item.id === subscriptionId);
    setManualCharge((current) => ({
      ...current,
      subscriptionId,
      name: selected?.name ?? current.name,
      amount: selected ? String(selected.price) : current.amount,
      currency: selected?.currency ?? current.currency,
      paymentMethodId: selected?.paymentMethodId || null,
    }));
  };
  const addManualCharge = async (event) => {
    event.preventDefault();
    setManualChargeError("");
    const amount = Number(manualCharge.amount);
    const today = localDateString(new Date());
    if (!manualCharge.name.trim() || !Number.isFinite(amount) || amount <= 0) {
      setManualChargeError("Indica un concepto y un importe válido.");
      return;
    }
    if (!manualCharge.date || manualCharge.date > today) {
      setManualChargeError("La fecha debe ser hoy o anterior.");
      return;
    }

    setSavingManualCharge(true);
    try {
      const record = {
        id: `charge:manual:${crypto.randomUUID()}`,
        recordType: "charge",
        subscriptionId:
          manualCharge.subscriptionId === "none"
            ? null
            : manualCharge.subscriptionId,
        subscriptionName: manualCharge.name.trim(),
        paymentMethodId: manualCharge.paymentMethodId || null,
        amount,
        currency: manualCharge.currency,
        date: manualCharge.date,
        status: "paid",
        manual: true,
      };
      await saveEncryptedObject("objetos", record, encryptionKey);
      setCharges((items) => [...items, record]);
      setManualDialogOpen(false);
      setManualCharge(emptyManualCharge());
    } catch (cause) {
      console.error("No se pudo guardar el cobro manual", cause);
      setManualChargeError("No se pudo guardar el cobro. Inténtalo de nuevo.");
    } finally {
      setSavingManualCharge(false);
    }
  };
  const removeCharge = async () => {
    if (!chargeToDelete) return;
    setDeletingCharge(true);
    setDeleteError("");
    try {
      await deleteEncryptedObject("objetos", chargeToDelete.id, encryptionKey);
      setCharges((items) => items.filter((item) => item.id !== chargeToDelete.id));
      setChargeToDelete(null);
    } catch (error) {
      console.error("No se pudo eliminar el cobro del historial", error);
      setDeleteError("No se pudo eliminar el registro. Inténtalo de nuevo.");
    } finally {
      setDeletingCharge(false);
    }
  };
  const historyCharges = [...charges].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <Card className="gap-0 overflow-hidden p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ChartNoAxesCombined className="size-4" />
            </span>
            <h3 className="font-heading font-semibold">Evolución del gasto</h3>
          </div>
          <p className="mt-3 font-heading text-3xl font-semibold tabular-nums">
            {chart.hasCurrent
              ? formatter.format(chart.currentTotal)
              : "Sin datos"}{" "}
            <span className="text-sm font-normal text-muted-foreground">
              en {period} {period === 1 ? "mes" : "meses"}
            </span>
          </p>
          <p
            className={`mt-1 flex items-center gap-1 text-xs ${delta <= 0 ? "text-emerald-600" : "text-amber-600"}`}
          >
            {canCompare ? (
              <>
                {delta <= 0 ? (
                  <ArrowDownRight className="size-3.5" />
                ) : (
                  <ArrowUpRight className="size-3.5" />
                )}
                {Math.abs(delta).toFixed(1)}% {delta <= 0 ? "menos" : "más"} que
                el período anterior
              </>
            ) : (
              "Aún faltan datos para comparar ambos períodos"
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => {
              setManualChargeError("");
              setManualCharge(emptyManualCharge());
              setManualDialogOpen(true);
            }}
          >
            <Plus className="size-4" />
            Añadir cobro
          </Button>
          <div className="flex rounded-xl bg-muted p-1">
            {periods.map((item) => (
              <Button
                key={item.value}
                variant={period === item.value ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setPeriod(item.value)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </div>
      </div>
      <div ref={chartAreaRef} className="relative mt-5 h-52 w-full">
        <svg
          viewBox="0 0 360 190"
          className="size-full overflow-visible"
          role="img"
          aria-label={`Gasto en suscripciones durante ${period} meses`}
          onClick={() => setSelectedPoint(null)}
        >
          <defs>
            <linearGradient id="spend-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity="0.3" />
              <stop
                offset="100%"
                stopColor="var(--chart-1)"
                stopOpacity="0.01"
              />
            </linearGradient>
          </defs>
          {[26, 73, 120, 168].map((y, index) => (
            <line
              key={index}
              x1="60"
              x2="350"
              y1={y}
              y2={y}
              stroke="currentColor"
              strokeOpacity="0.08"
              strokeDasharray="3 5"
            />
          ))}
          {[26, 73, 120, 168].map((y, index) => (
            <text
              key={y}
              x="54"
              y={y + 3}
              textAnchor="end"
              fontSize="9"
              fill="currentColor"
              className="text-muted-foreground"
            >
              {formatter.format((chart.scaleMax * (3 - index)) / 3)}
            </text>
          ))}
          <Line
            points={chart.previous}
            color="var(--muted-foreground)"
            fillId="previous-fill"
            dashed
            dots
            series="Mes anterior"
            selectedPoint={selectedPoint}
            onSelect={selectPoint}
          />
          <Line
            points={chart.current}
            color="var(--primary)"
            fillId="spend-fill"
            dots
            series="Período seleccionado"
            selectedPoint={selectedPoint}
            onSelect={selectPoint}
          />
          {selectedPoint && (
            <g pointerEvents="none" aria-hidden="true">
              <rect
                x={tooltipX}
                y={tooltipY}
                width="150"
                height="44"
                rx="8"
                fill="var(--popover)"
                stroke="var(--border)"
              />
              <text
                x={tooltipX + 8}
                y={tooltipY + 15}
                fill="var(--muted-foreground)"
                fontSize="9"
              >
                {monthLabel(selectedPoint.date)} · {selectedPoint.series}
              </text>
              <text
                x={tooltipX + 8}
                y={tooltipY + 33}
                fill="var(--popover-foreground)"
                fontSize="12"
                fontWeight="600"
              >
                {formatter.format(selectedPoint.value)}
              </text>
            </g>
          )}
        </svg>
      </div>
      <div
        className="mt-2 grid pl-[17%] pr-[2%]"
        style={{ gridTemplateColumns: `repeat(${period}, minmax(0, 1fr))` }}
      >
        {chart.months.map((date, index) => (
          <span
            key={keyOf(date)}
            className={`text-center capitalize text-[10px] text-muted-foreground sm:text-xs ${index % 2 ? "hidden sm:block" : ""}`}
          >
            {monthLabel(date)}
          </span>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t pt-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <i className="size-2.5 rounded-full bg-primary" />
          Período seleccionado ·{" "}
          {chart.hasCurrent
            ? formatter.format(chart.currentTotal)
            : "Sin datos"}
        </span>
        <span className="flex items-center gap-2">
          <i className="h-0 w-4 border-t-2 border-dashed border-muted-foreground" />
          Período anterior ·{" "}
          {chart.hasPrevious
            ? formatter.format(chart.previousTotal)
            : "Sin datos"}
        </span>
        <span className="basis-full text-[11px]">
          Cobros guardados en el historial.
        </span>
      </div>
      <details className="mt-4 rounded-xl border bg-muted/20">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
          Historial de cobros · {historyCharges.length}
          <span className="ml-2 font-normal text-muted-foreground">Puedes quitar registros incorrectos</span>
        </summary>
        {historyCharges.length ? (
          <ul className="max-h-64 divide-y overflow-y-auto border-t">
            {historyCharges.map((charge) => (
              <li key={charge.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{charge.subscriptionName || "Suscripción eliminada"}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(`${charge.date}T12:00:00`).toLocaleDateString("es-ES")}
                    {charge.manual && (
                      <span className="ml-2 font-medium text-primary">
                        Manual
                      </span>
                    )}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums">{new Intl.NumberFormat("es-ES", { style: "currency", currency: charge.currency || "EUR" }).format(Number(charge.amount) || 0)}</span>
                <Button type="button" variant="ghost" size="icon-sm" className="shrink-0 text-muted-foreground hover:text-destructive" aria-label={`Eliminar cobro de ${charge.subscriptionName || "suscripción"}`} title="Eliminar registro" onClick={() => { setDeleteError(""); setChargeToDelete(charge); }}><Trash2 className="size-4" /></Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-t px-4 py-4 text-sm text-muted-foreground">Todavía no hay cobros guardados.</p>
        )}
      </details>
      <Dialog
        open={manualDialogOpen}
        onOpenChange={(open) => {
          if (!savingManualCharge) setManualDialogOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Añadir cobro al historial</DialogTitle>
            <DialogDescription>
              Guarda un pago realizado para incluirlo en la gráfica y el
              historial.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={addManualCharge} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="manual-charge-subscription">
                Vincular a una suscripción (opcional)
              </Label>
              <Select
                value={manualCharge.subscriptionId}
                onValueChange={updateManualSubscription}
              >
                <SelectTrigger id="manual-charge-subscription">
                  <SelectValue placeholder="Sin vincular" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin vincular</SelectItem>
                  {subscriptions.map((subscription) => (
                    <SelectItem
                      key={subscription.id}
                      value={subscription.id}
                    >
                      {subscription.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="manual-charge-name">Concepto</Label>
              <Input
                id="manual-charge-name"
                value={manualCharge.name}
                onChange={(event) =>
                  setManualCharge((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="Ej. Netflix"
                maxLength={100}
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="manual-charge-amount">Importe</Label>
                <div className="flex gap-2">
                  <Input
                    id="manual-charge-amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="9,99"
                    value={manualCharge.amount}
                    onChange={(event) =>
                      setManualCharge((current) => ({
                        ...current,
                        amount: event.target.value,
                      }))
                    }
                    required
                  />
                  <Select
                    value={manualCharge.currency}
                    onValueChange={(currency) =>
                      setManualCharge((current) => ({ ...current, currency }))
                    }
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
                <Label htmlFor="manual-charge-date">Fecha del cobro</Label>
                <Input
                  id="manual-charge-date"
                  type="date"
                  max={localDateString(new Date())}
                  value={manualCharge.date}
                  onChange={(event) =>
                    setManualCharge((current) => ({
                      ...current,
                      date: event.target.value,
                    }))
                  }
                  required
                />
              </div>
            </div>
            {manualChargeError && (
              <p role="alert" className="text-sm text-destructive">
                {manualChargeError}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={savingManualCharge}
                onClick={() => setManualDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={savingManualCharge}>
                {savingManualCharge ? "Guardando…" : "Guardar cobro"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={Boolean(chargeToDelete)}
        onOpenChange={(open) => {
          if (!open && !deletingCharge) setChargeToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <span className="mb-1 flex size-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <Trash2 className="size-5" />
            </span>
            <AlertDialogTitle>Eliminar cobro del historial</AlertDialogTitle>
            <AlertDialogDescription>
              Se borrará este registro y se actualizará la gráfica. La suscripción no se modificará.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {chargeToDelete && (
            <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {chargeToDelete.subscriptionName || "Suscripción eliminada"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(`${chargeToDelete.date}T12:00:00`).toLocaleDateString("es-ES")}
                </p>
              </div>
              <span className="shrink-0 font-heading text-lg font-semibold tabular-nums">
                {new Intl.NumberFormat("es-ES", {
                  style: "currency",
                  currency: chargeToDelete.currency || "EUR",
                }).format(Number(chargeToDelete.amount) || 0)}
              </span>
            </div>
          )}
          {deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button type="button" variant="outline" disabled={deletingCharge}>
                Cancelar
              </Button>
            </AlertDialogCancel>
            <Button type="button" variant="destructive" onClick={removeCharge} disabled={deletingCharge}>
              {deletingCharge ? "Eliminando…" : "Eliminar cobro"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
