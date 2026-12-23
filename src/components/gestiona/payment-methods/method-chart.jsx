import { useState } from "react";
import { useI18n } from "../../../i18n/use-i18n";
import { useVault } from "../libs/vault-context";
import {
  billingDatesInMonth,
  localDateKey,
  monthKey,
} from "../subscriptions/billing";

const BASELINE = 150;
const HEIGHT = 126;
const series = [
  { id: "tickets", color: "var(--chart-1)", swatch: "bg-chart-1" },
  { id: "expected", color: "var(--chart-2)", swatch: "bg-chart-2" },
];
const sum = (values) => values.reduce((total, value) => total + value, 0);

export default function MethodChart({ method }) {
  const { t, money, date } = useI18n();
  const { tickets, subscriptions, preferences } = useVault();
  const { currency } = preferences;
  const [selected, setSelected] = useState(null);
  const own = (item) =>
    item.paymentMethodId === method.id && item.currency === currency;
  const today = new Date();
  const todayKey = localDateKey(today);
  const ownTickets = tickets.filter(own);

  const months = Array.from({ length: 6 }, (_, index) => {
    const first = new Date(
      today.getFullYear(),
      today.getMonth() + index,
      1,
      12,
    );
    return {
      first,
      tickets: sum(
        ownTickets
          .filter((ticket) => ticket.date?.startsWith(monthKey(first)))
          .map((ticket) => Number(ticket.amount) || 0),
      ),
      expected: sum(
        subscriptions
          .filter(own)
          .map(
            (item) =>
              billingDatesInMonth(
                item,
                first.getFullYear(),
                first.getMonth(),
              ).filter((day) => localDateKey(day) >= todayKey).length *
              Number(item.price),
          ),
      ),
    };
  });
  const max = Math.max(1, ...months.flatMap((m) => [m.tickets, m.expected]));

  return (
    <div className="grid gap-5">
      <dl className="grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-muted-foreground">
            {t("methods.ticketTotal")}
          </dt>
          <dd className="font-heading text-2xl font-semibold tabular-nums">
            {money(
              sum(ownTickets.map((ticket) => Number(ticket.amount) || 0)),
              currency,
            )}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">
            {t("methods.monthLeft")}
          </dt>
          <dd className="font-heading text-2xl font-semibold tabular-nums">
            {money(months[0].expected, currency)}
          </dd>
        </div>
      </dl>
      <figure className="grid gap-3 rounded-xl border p-4">
        <figcaption className="font-heading font-semibold">
          {t("methods.chartTitle")}
        </figcaption>
        <svg
          viewBox="0 0 540 180"
          className="w-full"
          role="group"
          aria-label={t("methods.chartTitle")}
        >
          <line
            x1="0"
            x2="540"
            y1={BASELINE + 0.5}
            y2={BASELINE + 0.5}
            stroke="var(--border)"
          />
          {months.map((month, index) => {
            const x = 20 + index * 87;
            const name = date(month.first, { month: "short" });
            return (
              <g key={monthKey(month.first)}>
                {series.map(({ id, color }, position) => {
                  const height = Math.max(2, (month[id] / max) * HEIGHT);
                  const active =
                    selected?.index === index && selected.id === id;
                  const select = () => setSelected({ index, id });
                  return (
                    <rect
                      key={id}
                      x={x + position * 32}
                      y={BASELINE - height}
                      width="28"
                      height={height}
                      rx="3"
                      fill={color}
                      role="button"
                      tabIndex="0"
                      aria-pressed={active}
                      aria-label={`${name}, ${t(`methods.series.${id}`)}: ${money(month[id], currency)}`}
                      className="outline-none focus-visible:stroke-foreground focus-visible:stroke-3 aria-pressed:stroke-foreground aria-pressed:stroke-2"
                      onClick={select}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter" && event.key !== " ") return;
                        event.preventDefault();
                        select();
                      }}
                    />
                  );
                })}
                <text
                  x={x + 30}
                  y="172"
                  textAnchor="middle"
                  fontSize="14"
                  fill="var(--muted-foreground)"
                >
                  {name}
                </text>
              </g>
            );
          })}
        </svg>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {series.map(({ id, swatch }) => (
            <li key={id} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`size-2.5 rounded-sm ${swatch}`}
              />
              {t(`methods.series.${id}`)}
            </li>
          ))}
        </ul>
        <p role="status" className="min-h-5 text-sm">
          {selected
            ? `${date(months[selected.index].first, { month: "long" })}, ${t(`methods.series.${selected.id}`)}: ${money(months[selected.index][selected.id], currency)}`
            : t("methods.chartHint")}
        </p>
      </figure>
    </div>
  );
}
