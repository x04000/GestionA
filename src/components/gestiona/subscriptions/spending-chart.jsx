import { useEffect, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Plus, Trash2 } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import { useVault } from "../libs/vault-context";
import ConfirmDialog from "../shared/confirm-dialog";
import { monthKey } from "./billing";
import ManualChargeDialog from "./manual-charge-dialog";

const periods = [1, 3, 6, 12];
const TOOLTIP_WIDTH = 176;
const HEIGHT = 240;
const TOP = 20;
const BASELINE = 204;
const LEFT = 72;
const RIGHT = 20;

const samePoint = (a, b) =>
  a?.series === b.series && monthKey(a.date) === monthKey(b.date);

function Line({ points, series, dashed = false, color, selected, onSelect }) {
  const { t, money, date } = useI18n();
  const path = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  return (
    <g>
      {!dashed && (
        <path
          d={`${path} L ${points.at(-1).x} ${BASELINE} L ${points[0].x} ${BASELINE} Z`}
          fill={color}
          fillOpacity="0.08"
        />
      )}
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={dashed ? "6 6" : undefined}
      />
      {points.map((point) => {
        const current = { ...point, series };
        const active = samePoint(selected, current);
        return (
          <circle
            key={monthKey(point.date)}
            cx={point.x}
            cy={point.y}
            r={active ? "7" : "5"}
            fill="var(--card)"
            stroke={color}
            strokeWidth={active ? "4" : "3"}
            role="button"
            tabIndex="0"
            aria-pressed={active}
            aria-label={`${date(point.date, { month: "long", year: "numeric" })}, ${t(`chart.${series}`)}: ${money(point.value, point.currency)}`}
            className="outline-none focus-visible:stroke-[6]"
            onClick={(event) => {
              event.stopPropagation();
              onSelect(current);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              onSelect(current);
            }}
          />
        );
      })}
    </g>
  );
}

function Tooltip({ point, width }) {
  const { t, money, date } = useI18n();
  const x =
    point.x + 12 + TOOLTIP_WIDTH <= width
      ? point.x + 12
      : point.x - TOOLTIP_WIDTH - 12;
  const y = point.y < 65 ? point.y + 12 : point.y - 60;
  return (
    <g pointerEvents="none" aria-hidden="true">
      <rect
        x={x}
        y={y}
        width={TOOLTIP_WIDTH}
        height="50"
        rx="8"
        fill="var(--popover)"
        stroke="var(--border)"
      />
      <text x={x + 8} y={y + 19} fill="var(--muted-foreground)" fontSize="12">
        {date(point.date, { month: "short", year: "numeric" })} ·{" "}
        {t(`chart.${point.series}`)}
      </text>
      <text
        x={x + 8}
        y={y + 39}
        fill="var(--popover-foreground)"
        fontSize="14"
        fontWeight="600"
      >
        {money(point.value, point.currency)}
      </text>
    </g>
  );
}

function History({ charges, onDelete }) {
  const { t, money, date } = useI18n();
  const sorted = [...charges].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <details className="mt-5 rounded-xl border">
      <summary className="flex min-h-11 items-center px-4 py-2 text-sm font-medium">
        {t("chart.history", { count: charges.length })}
      </summary>
      {sorted.length ? (
        <ul className="max-h-72 divide-y overflow-y-auto border-t">
          {sorted.map((charge) => (
            <li key={charge.id} className="flex items-center gap-3 px-4 py-2">
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-medium">
                  {charge.subscriptionName}
                </p>
                <p className="text-muted-foreground">
                  {date(charge.date)}
                  {charge.manual && ` · ${t("chart.manual")}`}
                </p>
              </div>
              <span className="text-sm font-semibold tabular-nums">
                {money(charge.amount, charge.currency)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t("chart.deleteOne", {
                  name: charge.subscriptionName,
                })}
                onClick={() => onDelete(charge)}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t px-4 py-4 text-sm text-muted-foreground">
          {t("chart.noHistory")}
        </p>
      )}
    </details>
  );
}

export default function SpendingChart() {
  const { t, money, date } = useI18n();
  const { charges, preferences, remove } = useVault();
  const { currency } = preferences;
  const [period, setPeriod] = useState(6);
  const [selected, setSelected] = useState(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [width, setWidth] = useState(360);
  const chartRef = useRef(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.max(280, entry.contentRect.width));
      setSelected(null);
    });
    observer.observe(chartRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!selected) return undefined;
    const dismiss = (event) => {
      if (!chartRef.current?.contains(event.target)) setSelected(null);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [selected]);

  const now = new Date();
  const totalsFor = (monthsBack) =>
    Array.from({ length: period }, (_, index) => {
      const month = new Date(
        now.getFullYear(),
        now.getMonth() - monthsBack - period + 1 + index,
        1,
        12,
      );
      const matches = charges.filter(
        (charge) =>
          charge.currency === currency &&
          charge.date.startsWith(monthKey(month)),
      );
      return {
        date: month,
        currency,
        value: matches.reduce((sum, item) => sum + Number(item.amount), 0),
      };
    });
  const current = totalsFor(0);
  const previous = totalsFor(period);
  const max = Math.max(1, ...[...current, ...previous].map((p) => p.value));
  const place = (points) =>
    points.map((point, index) => ({
      ...point,
      x:
        points.length === 1
          ? (LEFT + width - RIGHT) / 2
          : LEFT + (index * (width - LEFT - RIGHT)) / (points.length - 1),
      y: BASELINE - (point.value / max) * (BASELINE - TOP),
    }));
  const total = (points) => points.reduce((sum, point) => sum + point.value, 0);
  const hasPrevious = total(previous) > 0;
  const change = hasPrevious
    ? (total(current) - total(previous)) / total(previous)
    : 0;
  const ChangeIcon = change <= 0 ? ArrowDownRight : ArrowUpRight;
  const rounded = { maximumFractionDigits: 0 };

  return (
    <section
      aria-labelledby="chart-heading"
      className="rounded-2xl border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="chart-heading" className="font-heading font-semibold">
            {t("chart.title", { count: period })}
          </h2>
          <p className="mt-1 font-heading text-3xl font-semibold tabular-nums">
            {money(total(current), currency)}
          </p>
          <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
            {hasPrevious ? (
              <>
                <ChangeIcon className="size-4" aria-hidden="true" />
                {t(change <= 0 ? "chart.less" : "chart.more", {
                  percent: Math.round(Math.abs(change) * 100),
                })}
              </>
            ) : (
              t("chart.noComparison")
            )}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setAdding(true)}
        >
          <Plus aria-hidden="true" />
          {t("chart.add")}
        </Button>
      </div>
      <div
        role="group"
        aria-label={t("chart.period")}
        className="mt-4 flex flex-wrap gap-1"
      >
        {periods.map((months) => (
          <Button
            key={months}
            variant="ghost"
            className="aria-pressed:border-primary aria-pressed:text-primary"
            size="sm"
            aria-pressed={period === months}
            onClick={() => {
              setPeriod(months);
              setSelected(null);
            }}
          >
            {t("chart.months", { count: months })}
          </Button>
        ))}
      </div>
      <div ref={chartRef} className="mt-4">
        <svg
          viewBox={`0 0 ${width} ${HEIGHT}`}
          height={HEIGHT}
          className="block w-full overflow-visible"
          role="group"
          aria-labelledby="chart-heading"
          onClick={() => setSelected(null)}
        >
          {[0, 1, 2, 3].map((index) => {
            const y = TOP + ((BASELINE - TOP) * index) / 3;
            return (
              <g key={y}>
                <line
                  x1={LEFT}
                  x2={width - RIGHT}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity="0.1"
                />
                <text
                  x={LEFT - 14}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="12"
                  fill="var(--muted-foreground)"
                >
                  {money((max * (3 - index)) / 3, currency, rounded)}
                </text>
              </g>
            );
          })}
          {place(current).map((point, index) =>
            period === 12 && index % 2 ? null : (
              <text
                key={monthKey(point.date)}
                x={point.x}
                y={BASELINE + 26}
                textAnchor="middle"
                fontSize="12"
                fill="var(--muted-foreground)"
              >
                {date(point.date, { month: "short" })}
              </text>
            ),
          )}
          {hasPrevious && (
            <Line
              points={place(previous)}
              series="previous"
              color="var(--chart-2)"
              dashed
              selected={selected}
              onSelect={setSelected}
            />
          )}
          <Line
            points={place(current)}
            series="current"
            color="var(--chart-1)"
            selected={selected}
            onSelect={setSelected}
          />
          {selected && <Tooltip point={selected} width={width} />}
        </svg>
      </div>
      {hasPrevious && (
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          <li className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="w-4 border-t-[3px] border-chart-1"
            />
            {t("chart.current")}
          </li>
          <li className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="w-4 border-t-[3px] border-dashed border-chart-2"
            />
            {t("chart.previous")}: {money(total(previous), currency)}
          </li>
        </ul>
      )}
      <History charges={charges} onDelete={setDeleting} />
      {adding && <ManualChargeDialog onClose={() => setAdding(false)} />}
      {deleting && (
        <ConfirmDialog
          title={t("chart.deleteOne", { name: deleting.subscriptionName })}
          description={t("chart.deleteDescription", {
            date: date(deleting.date),
            amount: money(deleting.amount, deleting.currency),
          })}
          confirmLabel={t("common.delete")}
          onConfirm={() => remove(deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  );
}
