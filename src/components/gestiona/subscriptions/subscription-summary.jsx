import { CalendarClock, CircleCheck, CreditCard, Wallet } from "lucide-react";
import { Card } from "../../ui/card";
import { billingDatesInMonth } from "./billing";

const money = (amount, currency = "EUR") =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency }).format(
    amount,
  );

function monthlyEquivalent(subscription) {
  const price = Number(subscription.price) || 0;
  if (subscription.cycle === "weekly") return (price * 52) / 12;
  if (subscription.cycle === "quarterly") return price / 3;
  if (subscription.cycle === "semiannual") return price / 6;
  if (subscription.cycle === "yearly") return price / 12;
  if (subscription.cycle === "custom") {
    const interval = Number(subscription.customInterval) || 2;
    const months =
      interval *
      (subscription.customUnit === "weeks"
        ? 7 / 30.4375
        : subscription.customUnit === "years"
          ? 12
          : 1);
    return price / months;
  }
  return price;
}

export default function SubscriptionSummary({ subscriptions }) {
  const now = new Date();
  const monthBills = subscriptions.flatMap((subscription) =>
    billingDatesInMonth(subscription, now.getFullYear(), now.getMonth()).map(
      (date) => ({ subscription, date }),
    ),
  );
  const euroBills = monthBills.filter(
    ({ subscription }) => subscription.currency === "EUR",
  );
  const expected = euroBills.reduce(
    (total, bill) => total + Number(bill.subscription.price),
    0,
  );
  const overdueEstimate = euroBills
    .filter((bill) => bill.date <= now)
    .reduce((total, bill) => total + Number(bill.subscription.price), 0);
  const upcoming = monthBills
    .filter((bill) => bill.date > now)
    .sort((a, b) => a.date - b.date)[0];
  const nextLabel = upcoming
    ? `${upcoming.subscription.name} · ${new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" }).format(upcoming.date)}`
    : "No quedan cobros este mes";
  const monthly = subscriptions
    .filter((subscription) => subscription.currency === "EUR")
    .reduce(
      (total, subscription) => total + monthlyEquivalent(subscription),
      0,
    );
  const metrics = [
    {
      label: "Previsto este mes · EUR",
      value: money(expected),
      note: "Según las renovaciones registradas",
      icon: Wallet,
    },
    {
      label: "Vencido este mes · EUR",
      value: money(overdueEstimate),
      note: "Estimación por fecha; no confirma el pago",
      icon: CircleCheck,
    },
    {
      label: "Próximo cobro",
      value: nextLabel,
      note: upcoming
        ? money(upcoming.subscription.price, upcoming.subscription.currency)
        : "",
      icon: CalendarClock,
      compact: true,
    },
  ];
  return (
    <section
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      aria-label="Resumen de suscripciones"
    >
      {metrics.map(({ label, value, note, icon: Icon, compact }) => (
        <Card key={label} className="gap-3 p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>{label}</span>
            <Icon className="size-4" />
          </div>
          <p
            className={`font-heading font-semibold tabular-nums ${compact ? "text-base" : "text-2xl"}`}
          >
            {value}
          </p>
          <p className="truncate text-xs text-muted-foreground">{note}</p>
        </Card>
      ))}
      <Card className="gap-3 p-4">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Coste mensual medio · EUR</span>
          <CreditCard className="size-4" />
        </div>
        <p className="font-heading text-2xl font-semibold tabular-nums">
          {money(monthly)}
        </p>
        <p className="text-xs text-muted-foreground">
          Prorratea los ciclos. Excluye otras monedas.
        </p>
      </Card>
    </section>
  );
}
