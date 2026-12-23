import { downloadText } from "./files";

const escapeText = (value) =>
  String(value)
    .replace(/[\\;,]/g, "\\$&")
    .replace(/\r?\n/g, "\\n");
const compactDate = (date) => date.replaceAll("-", "");

// RFC 5545 limits lines to 75 octets; 24 characters stay under it in any script.
const fold = (line) => line.match(/.{1,24}/gu).join("\r\n ");

function recurrence({ cycle, customInterval, customUnit, nextCharge }) {
  const interval = Number(customInterval) || 2;
  if (cycle === "weekly") return "FREQ=WEEKLY";
  if (cycle === "custom" && customUnit === "weeks")
    return `FREQ=WEEKLY;INTERVAL=${interval}`;
  const months =
    { quarterly: 3, semiannual: 6, yearly: 12 }[cycle] ??
    (cycle === "custom" ? interval * (customUnit === "years" ? 12 : 1) : 1);
  const day = Number(nextCharge.slice(8, 10));
  // Day 31 falls back to the last day of shorter months.
  const shortMonths =
    day > 28
      ? `;BYMONTHDAY=${[28, 29, 30, 31].filter((value) => value <= day).join(",")};BYSETPOS=-1`
      : "";
  return `FREQ=MONTHLY;INTERVAL=${months}${shortMonths}`;
}

function nextDay(date) {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

export function downloadReminders(subscriptions, { t, money }) {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
  const events = subscriptions
    .filter((subscription) => !subscription.paused)
    .flatMap((subscription) => {
      const values = {
        name: subscription.name,
        price: money(subscription.price, subscription.currency),
      };
      const title = t(
        subscription.trial ? "reminder.trialTitle" : "reminder.title",
        values,
      );
      return [
        "BEGIN:VEVENT",
        `UID:${subscription.id}@gestiona`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${compactDate(subscription.nextCharge)}`,
        `DTEND;VALUE=DATE:${compactDate(nextDay(subscription.nextCharge))}`,
        ...(subscription.trial ? [] : [`RRULE:${recurrence(subscription)}`]),
        `SUMMARY:${escapeText(title)}`,
        "TRANSP:TRANSPARENT",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeText(title)}`,
        // 9:00 the day before, or two days before when a trial can still be cancelled.
        `TRIGGER:${subscription.trial ? "-PT39H" : "-PT15H"}`,
        "END:VALARM",
        "END:VEVENT",
      ];
    });
  downloadText(
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//GestionA//GestionA//ES",
      "CALSCALE:GREGORIAN",
      ...events,
      "END:VCALENDAR",
      "",
    ]
      .map((line) => (line ? fold(line) : line))
      .join("\r\n"),
    "gestiona.ics",
    "text/calendar",
  );
}
