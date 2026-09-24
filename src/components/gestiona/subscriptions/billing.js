export function advanceBillingDate(date, subscription) {
  if (subscription.cycle === "weekly")
    return new Date(date.getTime() + 7 * 86400000);
  let months = 1;
  if (subscription.cycle === "quarterly") months = 3;
  else if (subscription.cycle === "semiannual") months = 6;
  else if (subscription.cycle === "yearly") months = 12;
  else if (subscription.cycle === "custom") {
    const interval = Number(subscription.customInterval) || 2;
    if (subscription.customUnit === "weeks")
      return new Date(date.getTime() + interval * 7 * 86400000);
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

export function billingDatesInMonth(subscription, year, month) {
  let current = new Date(`${subscription.nextCharge}T12:00:00`);
  if (Number.isNaN(current.getTime())) return [];
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 1);
  let advances = 0;
  while (current < start && advances < 2400) {
    current = advanceBillingDate(current, subscription);
    advances += 1;
  }
  const dates = [];
  while (current < end && advances < 2401) {
    dates.push(current);
    current = advanceBillingDate(current, subscription);
    advances += 1;
  }
  return dates;
}

export function billingDateInMonth(subscription, targetDate) {
  return (
    billingDatesInMonth(
      subscription,
      targetDate.getFullYear(),
      targetDate.getMonth(),
    ).length > 0
  );
}
