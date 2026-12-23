import { useState } from "react";
import { Link2, Plus } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import { useVault } from "../libs/vault-context";
import EmptyState from "../shared/empty-state";
import PageHeader from "../shared/page-header";
import {
  localDateKey,
  monthCharges,
  monthlyEquivalent,
  upcomingCharges,
} from "../subscriptions/billing";
import BrandLogo from "../subscriptions/brand-logo";
import { categoryName } from "../subscriptions/catalog";
import SpendingChart from "../subscriptions/spending-chart";
import BudgetDialog from "./budget-dialog";

const UPCOMING_DAYS = 30;
const UPCOMING_LIMIT = 5;
const sum = (items, pick) =>
  items.reduce((total, item) => total + pick(item), 0);

function BudgetBar({ budget, spent, expected, currency, onEdit }) {
  const { t, money } = useI18n();
  const left = budget - expected;
  const share = (amount) => `${Math.min(100, (amount / budget) * 100)}%`;
  return (
    <div className="grid gap-2">
      <div
        role="img"
        aria-label={t("budget.of", {
          spent: money(expected, currency),
          budget: money(budget, currency),
        })}
        className="relative h-3 overflow-hidden rounded-full bg-muted ring-1 ring-foreground/20 ring-inset"
      >
        <span
          className="absolute inset-y-0 left-0 bg-primary/40"
          style={{ width: share(expected) }}
        />
        <span
          className="absolute inset-y-0 left-0 bg-primary"
          style={{ width: share(spent) }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm">
        <p className={left < 0 ? "font-medium text-destructive" : ""}>
          {t(left < 0 ? "budget.over" : "budget.left", {
            amount: money(Math.abs(left), currency),
            budget: money(budget, currency),
          })}
        </p>
        <Button variant="ghost" size="sm" onClick={onEdit}>
          {t("budget.edit")}
        </Button>
      </div>
    </div>
  );
}

function MonthPanel({ subscriptions, charges, preferences }) {
  const { t, money, date } = useI18n();
  const [editingBudget, setEditingBudget] = useState(false);
  const { currency, budget } = preferences;
  const now = new Date();
  const inCurrency = (item) => item.currency === currency;
  const month = monthCharges(
    subscriptions,
    charges,
    now.getFullYear(),
    now.getMonth(),
  ).filter(inCurrency);
  const expected = sum(month, (charge) => charge.amount);
  const spent = sum(
    month.filter((charge) => charge.recorded),
    (charge) => charge.amount,
  );
  const active = subscriptions.filter((item) => !item.paused);
  const average = sum(active.filter(inCurrency), monthlyEquivalent);
  const excluded = active.filter((item) => !inCurrency(item)).length;

  return (
    <section
      aria-labelledby="month-heading"
      className="flex flex-col gap-6 rounded-2xl border bg-card p-5 sm:p-7"
    >
      <div>
        <h2
          id="month-heading"
          className="text-sm text-muted-foreground first-letter:uppercase"
        >
          {t("overview.month", {
            month: date(now, { month: "long", year: "numeric" }),
          })}
        </h2>
        <p className="mt-1 font-heading text-5xl font-semibold tracking-tight break-words tabular-nums sm:text-6xl">
          {money(expected, currency)}
        </p>
        <p className="mt-2 text-sm">
          {t("overview.spentAndLeft", {
            spent: money(spent, currency),
            left: money(expected - spent, currency),
          })}
        </p>
      </div>
      {budget > 0 ? (
        <BudgetBar
          budget={budget}
          spent={spent}
          expected={expected}
          currency={currency}
          onEdit={() => setEditingBudget(true)}
        />
      ) : (
        <Button
          variant="outline"
          className="w-fit"
          onClick={() => setEditingBudget(true)}
        >
          {t("budget.set")}
        </Button>
      )}
      <dl className="mt-auto grid grid-cols-2 gap-4 border-t pt-4">
        <div>
          <dt className="text-sm text-muted-foreground">
            {t("overview.average")}
          </dt>
          <dd className="font-heading text-xl font-semibold tabular-nums">
            {money(average, currency)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">
            {t("overview.yearly")}
          </dt>
          <dd className="font-heading text-xl font-semibold tabular-nums">
            {money(average * 12, currency)}
          </dd>
        </div>
      </dl>
      {excluded > 0 && (
        <p className="text-sm text-muted-foreground">
          {t("overview.excluded", { count: excluded, currency })}
        </p>
      )}
      {editingBudget && (
        <BudgetDialog onClose={() => setEditingBudget(false)} />
      )}
    </section>
  );
}

function Upcoming({ subscriptions, onNavigate }) {
  const { t, money, date, relativeDay } = useI18n();
  const charges = upcomingCharges(subscriptions, UPCOMING_DAYS);
  return (
    <section
      aria-labelledby="upcoming-heading"
      className="flex flex-col rounded-2xl border bg-card p-5 sm:p-6"
    >
      <h2 id="upcoming-heading" className="font-heading font-semibold">
        {t("overview.upcoming")}
      </h2>
      {charges.length ? (
        <ol className="mt-2 divide-y">
          {charges
            .slice(0, UPCOMING_LIMIT)
            .map(({ subscription, date: chargeDate }) => (
              <li key={`${subscription.id}-${localDateKey(chargeDate)}`}>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate("subscriptions", { editId: subscription.id })
                  }
                  className="flex min-h-14 w-full items-center gap-3 rounded-lg py-2 text-left outline-none hover:bg-muted active:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <BrandLogo subscription={subscription} className="size-9" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {subscription.name}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {subscription.trial
                        ? t("subs.trialEnds", { when: relativeDay(chargeDate) })
                        : `${relativeDay(chargeDate)} · ${date(chargeDate, { day: "numeric", month: "short" })}`}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">
                    {money(subscription.price, subscription.currency)}
                  </span>
                </button>
              </li>
            ))}
        </ol>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          {t("overview.noUpcoming")}
        </p>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="mt-auto -ml-2 w-fit"
        onClick={() => onNavigate("calendar")}
      >
        {t("overview.openCalendar")}
      </Button>
    </section>
  );
}

function CategoryBreakdown({ subscriptions, currency }) {
  const { t, money } = useI18n();
  const totals = {};
  for (const item of subscriptions) {
    if (item.paused || item.currency !== currency) continue;
    const name = categoryName(t, item.category);
    totals[name] = (totals[name] ?? 0) + monthlyEquivalent(item);
  }
  const rows = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  if (rows.length < 2) return null;
  return (
    <section aria-labelledby="categories-heading">
      <h2 id="categories-heading" className="font-heading font-semibold">
        {t("overview.categories")}
      </h2>
      <dl className="mt-3 grid gap-3">
        {rows.map(([name, amount]) => (
          <div
            key={name}
            className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 text-sm"
          >
            <dt>{name}</dt>
            <dd className="font-medium tabular-nums">
              {money(amount, currency)}
            </dd>
            <span
              aria-hidden="true"
              className="col-span-2 h-1.5 rounded-full bg-chart-1"
              style={{ width: `${Math.max(1, (amount / rows[0][1]) * 100)}%` }}
            />
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function OverviewPage({ onNavigate }) {
  const { t } = useI18n();
  const { subscriptions, charges, preferences } = useVault();

  if (!subscriptions.length && !charges.length)
    return (
      <>
        <PageHeader title={t("nav.overview")} />
        <EmptyState
          title={t("overview.empty")}
          description={t("subs.emptyHint")}
        >
          <Button onClick={() => onNavigate("subscriptions", { create: true })}>
            <Plus aria-hidden="true" />
            {t("subs.add")}
          </Button>
          <Button
            variant="outline"
            onClick={() => onNavigate("settings", { tab: "sync" })}
          >
            <Link2 aria-hidden="true" />
            {t("sync.link")}
          </Button>
        </EmptyState>
      </>
    );

  return (
    <>
      <PageHeader title={t("nav.overview")}>
        <Button onClick={() => onNavigate("subscriptions", { create: true })}>
          <Plus aria-hidden="true" />
          {t("subs.add")}
        </Button>
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <MonthPanel
          subscriptions={subscriptions}
          charges={charges}
          preferences={preferences}
        />
        <Upcoming subscriptions={subscriptions} onNavigate={onNavigate} />
      </div>
      <SpendingChart />
      <CategoryBreakdown
        subscriptions={subscriptions}
        currency={preferences.currency}
      />
    </>
  );
}
