import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChartNoAxesCombined,
} from "lucide-react";
import { Button } from "../../ui/button";
import { Card } from "../../ui/card";
import { getEncryptedObjects } from "../libs/idb";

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

function Line({ points, color, fillId, dashed = false, dots = false }) {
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
            r="5"
            fill="var(--card)"
            stroke={color}
            strokeWidth="3"
          >
            <title>{`${monthLabel(point.date)}: ${formatter.format(point.value)}`}</title>
          </circle>
        ))}
    </g>
  );
}

export default function SpendingChart({ encryptionKey, refreshKey }) {
  const [period, setPeriod] = useState(6);
  const [charges, setCharges] = useState([]);
  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();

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
        x: 24 + index * (312 / Math.max(items.length - 1, 1)),
        y: 168 - (point.value / max) * 142,
      }));
    const currentTotal = current.reduce((sum, point) => sum + point.value, 0);
    const previousTotal = previous.reduce((sum, point) => sum + point.value, 0);
    return {
      current: place(current),
      previous: place(previous),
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
      <div className="mt-5 h-52 w-full">
        <svg
          viewBox="0 0 360 190"
          className="size-full overflow-visible"
          role="img"
          aria-label={`Gasto en suscripciones durante ${period} meses`}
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
          {[35, 80, 125, 170].map((y) => (
            <line
              key={y}
              x1="20"
              x2="340"
              y1={y}
              y2={y}
              stroke="currentColor"
              strokeOpacity="0.08"
              strokeDasharray="3 5"
            />
          ))}
          <Line
            points={chart.previous}
            color="var(--muted-foreground)"
            fillId="previous-fill"
            dashed
          />
          <Line
            points={chart.current}
            color="var(--primary)"
            fillId="spend-fill"
            dots
          />
        </svg>
      </div>
      <div
        className="mt-2 grid"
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
          Cobros estimados guardados en la app; no está conectada al banco. Solo
          incluye EUR.
        </span>
      </div>
    </Card>
  );
}
