import { useState } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import { downloadReminders } from "../libs/ics";
import { useVault } from "../libs/vault-context";
import PageHeader from "../shared/page-header";
import { localDateKey, monthCharges } from "../subscriptions/billing";
import BrandLogo from "../subscriptions/brand-logo";

const logoFor = (charge) =>
  charge.subscription ?? { name: charge.name, color: "#52525b" };

function firstWeekday(locale) {
  const info = new Intl.Locale(locale);
  // 1 is Monday and 7 is Sunday. Firefox does not expose it yet.
  return (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay ?? 1;
}

function totalsByCurrency(charges) {
  const totals = {};
  for (const { currency, amount } of charges)
    totals[currency] = (totals[currency] ?? 0) + amount;
  return Object.entries(totals);
}

export default function CalendarPage() {
  const i18n = useI18n();
  const { t, money, date, locale } = i18n;
  const { subscriptions, charges } = useVault();
  const today = new Date();
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState("");

  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1, 12);
  const year = first.getFullYear();
  const month = first.getMonth();
  const leading = (first.getDay() - (firstWeekday(locale) % 7) + 7) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const monthItems = monthCharges(subscriptions, charges, year, month);
  const listed = selected
    ? monthItems.filter((charge) => charge.date === selected)
    : monthItems;
  const totals = totalsByCurrency(monthItems);
  const active = subscriptions.filter((item) => !item.paused);

  const move = (next) => {
    setOffset(next);
    setSelected("");
  };

  return (
    <>
      <PageHeader
        title={t("nav.calendar")}
        description={t("calendar.description")}
      >
        {active.length > 0 && (
          <Button
            variant="outline"
            onClick={() => downloadReminders(active, i18n)}
          >
            <CalendarPlus aria-hidden="true" />
            {t("reminder.addAll")}
          </Button>
        )}
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[1.7fr_1fr]">
        <section
          aria-labelledby="calendar-month"
          className="rounded-2xl border bg-card p-1 pb-2 sm:p-5"
        >
          <div className="mb-3 flex items-center gap-1 pt-1 pl-2 sm:p-0">
            <h2
              id="calendar-month"
              aria-live="polite"
              className="mr-auto pl-1 font-heading text-lg font-semibold first-letter:uppercase"
            >
              {date(first, { month: "long", year: "numeric" })}
            </h2>
            {offset !== 0 && (
              <Button variant="ghost" size="sm" onClick={() => move(0)}>
                {t("calendar.today")}
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("calendar.previous")}
              onClick={() => move(offset - 1)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("calendar.next")}
              onClick={() => move(offset + 1)}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
          <div className="grid grid-cols-7 gap-px sm:gap-1">
            {Array.from({ length: 7 }, (_, index) => (
              <span
                key={index}
                className="py-1 text-center text-xs text-muted-foreground"
              >
                {date(new Date(year, month, 1 - leading + index, 12), {
                  weekday: "short",
                })}
              </span>
            ))}
            {Array.from({ length: days }, (_, index) => {
              const day = new Date(year, month, index + 1, 12);
              const key = localDateKey(day);
              const items = monthItems.filter((charge) => charge.date === key);
              const isToday = key === localDateKey(today);
              const style =
                index === 0 ? { gridColumnStart: leading + 1 } : undefined;
              const number = (
                <span
                  className={`flex size-6 items-center justify-center rounded-md text-xs tabular-nums ${isToday ? "bg-primary font-semibold text-primary-foreground" : ""}`}
                >
                  {index + 1}
                </span>
              );
              const cell =
                "flex min-h-14 flex-col items-center gap-1 rounded-lg p-1 sm:min-h-20 sm:items-start sm:p-1.5";
              if (!items.length)
                return (
                  <div
                    key={key}
                    style={style}
                    className={`${cell} text-muted-foreground`}
                    aria-current={isToday ? "date" : undefined}
                  >
                    {number}
                  </div>
                );
              return (
                <button
                  key={key}
                  type="button"
                  style={style}
                  aria-pressed={selected === key}
                  aria-current={isToday ? "date" : undefined}
                  aria-label={`${date(day, { day: "numeric", month: "long" })}: ${items.map((item) => item.name).join(", ")}`}
                  onClick={() => setSelected(selected === key ? "" : key)}
                  className={`${cell} border outline-none hover:border-primary active:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:bg-sidebar-accent`}
                >
                  {number}
                  <span className="flex flex-wrap items-center justify-center gap-0.5 sm:justify-start sm:gap-1">
                    {items.slice(0, items.length > 2 ? 1 : 2).map((charge) => (
                      <BrandLogo
                        key={charge.id}
                        subscription={logoFor(charge)}
                        className="size-4 text-[10px] sm:size-7 sm:text-sm"
                      />
                    ))}
                    {items.length > 2 && (
                      <span className="text-[11px] font-medium">
                        +{items.length - 1}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
        <section
          aria-labelledby="calendar-list"
          className="rounded-2xl border bg-card p-5"
        >
          <div className="flex min-h-11 items-center justify-between gap-2">
            <h2 id="calendar-list" className="font-heading font-semibold">
              {selected
                ? date(selected, { day: "numeric", month: "long" })
                : t("calendar.wholeMonth")}
            </h2>
            {selected && (
              <Button variant="ghost" size="sm" onClick={() => setSelected("")}>
                {t("calendar.showAll")}
              </Button>
            )}
          </div>
          {listed.length ? (
            <ul className="divide-y">
              {listed.map((charge) => (
                <li key={charge.id} className="flex items-center gap-3 py-2.5">
                  <BrandLogo
                    subscription={logoFor(charge)}
                    className="size-8"
                  />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="truncate font-medium">{charge.name}</p>
                    <p className="text-muted-foreground">
                      {date(charge.date, { day: "numeric", month: "short" })} ·{" "}
                      {t(
                        charge.recorded
                          ? "calendar.recorded"
                          : "calendar.expected",
                      )}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {money(charge.amount, charge.currency)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("calendar.empty")}
            </p>
          )}
          {!selected && totals.length > 0 && (
            <p className="mt-2 flex justify-between gap-3 border-t pt-3 text-sm">
              <span>{t("common.total")}</span>
              <span className="text-right font-semibold tabular-nums">
                {totals
                  .map(([currency, amount]) => money(amount, currency))
                  .join(" + ")}
              </span>
            </p>
          )}
        </section>
      </div>
    </>
  );
}
