export const localDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const monthKey = (date) => localDateKey(date).slice(0, 7);

export const isSubscription = (item) =>
  ![
    "charge",
    "ticket",
    "ticket-category",
    "payment-method",
    "app-setting",
    "deleted",
  ].includes(item.recordType) &&
  typeof item.name === "string" &&
  Number.isFinite(Number(item.price)) &&
  typeof item.nextCharge === "string";

export function advanceBillingDate(date, subscription) {
  if (subscription.cycle === "weekly") return addDays(date, 7);
  let months = 1;
  if (subscription.cycle === "quarterly") months = 3;
  else if (subscription.cycle === "semiannual") months = 6;
  else if (subscription.cycle === "yearly") months = 12;
  else if (subscription.cycle === "custom") {
    const interval = Number(subscription.customInterval) || 2;
    if (subscription.customUnit === "weeks") return addDays(date, interval * 7);
    months = interval * (subscription.customUnit === "years" ? 12 : 1);
  }
  const day = date.getDate();
  const next = new Date(date.getFullYear(), date.getMonth() + months, 1, 12);
  next.setDate(
    Math.min(
      day,
      new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate(),
    ),
  );
  return next;
}

const addDays = (date, days) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);

export function billingDatesInMonth(subscription, year, month) {
  return billingDatesBetween(
    subscription,
    new Date(year, month, 1),
    new Date(year, month + 1, 1),
  );
}

/** Dates in [start, end). Paused subscriptions have no future dates. */
export function billingDatesBetween(subscription, start, end) {
  if (subscription.paused) return [];
  let current = new Date(`${subscription.nextCharge}T12:00:00`);
  if (Number.isNaN(current.getTime())) return [];
  const dates = [];
  for (let step = 0; current < end && step < 2400; step += 1) {
    if (current >= start) dates.push(current);
    current = advanceBillingDate(current, subscription);
  }
  return dates;
}

export function upcomingCharges(subscriptions, days) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + days + 1,
  );
  return subscriptions
    .flatMap((subscription) =>
      billingDatesBetween(subscription, start, end).map((date) => ({
        subscription,
        date,
      })),
    )
    .sort((a, b) => a.date - b.date);
}

export function monthlyEquivalent(subscription) {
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

export const chargeFor = (subscription, date) => ({
  id: `charge:${subscription.id}:${date}`,
  recordType: "charge",
  subscriptionId: subscription.id,
  subscriptionName: subscription.name,
  paymentMethodId: subscription.paymentMethodId || null,
  amount: subscription.price,
  currency: subscription.currency,
  date,
  status: "estimated",
});

/**
 * Moves a subscription to its next date from today on.
 * Returns null when it is already up to date.
 */
export function catchUp(subscription) {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  let next = new Date(`${subscription.nextCharge}T12:00:00`);
  const missed = [];
  while (next < today && missed.length < 2400) {
    missed.push(localDateKey(next));
    next = advanceBillingDate(next, subscription);
  }
  if (!missed.length || Number.isNaN(next.getTime()) || next < today)
    return null;
  return {
    subscription: {
      ...subscription,
      nextCharge: localDateKey(next),
      trial: false,
    },
    missed,
  };
}

/** Saved charges of a month plus the renewals still to come in it. */
export function monthCharges(subscriptions, charges, year, month) {
  const key = monthKey(new Date(year, month, 1));
  const today = localDateKey();
  const byId = new Map(subscriptions.map((item) => [item.id, item]));
  const recorded = charges
    .filter((charge) => charge.date.startsWith(key))
    .map((charge) => ({
      id: charge.id,
      name: charge.subscriptionName,
      amount: Number(charge.amount) || 0,
      currency: charge.currency || "EUR",
      date: charge.date,
      subscription: byId.get(charge.subscriptionId),
      recorded: true,
    }));
  const recordedIds = new Set(recorded.map((charge) => charge.id));
  const expected = subscriptions.flatMap((subscription) =>
    billingDatesInMonth(subscription, year, month)
      .map((date) => chargeFor(subscription, localDateKey(date)))
      .filter((charge) => charge.date >= today && !recordedIds.has(charge.id))
      .map((charge) => ({
        id: charge.id,
        name: subscription.name,
        amount: Number(subscription.price) || 0,
        currency: subscription.currency,
        date: charge.date,
        subscription,
        recorded: false,
      })),
  );
  return [...recorded, ...expected].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}
