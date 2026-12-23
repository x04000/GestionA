import {
  CalendarPlus,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Trash2,
} from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import { Card } from "../../ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
import { downloadReminders } from "../libs/ics";
import { localDateKey, monthlyEquivalent } from "./billing";
import BrandLogo from "./brand-logo";
import { categoryName } from "./catalog";

function cycleName(t, { cycle, customInterval, customUnit }) {
  return cycle === "custom"
    ? t(`cycles.every.${customUnit ?? "months"}`, {
        count: Number(customInterval) || 2,
      })
    : t(`cycles.${cycle ?? "monthly"}`);
}

export default function SubscriptionCard({
  subscription,
  onEdit,
  onDelete,
  onTogglePause,
}) {
  const i18n = useI18n();
  const { t, money, date, relativeDay } = i18n;
  const { paused, trial, nextCharge, currency } = subscription;
  const now = new Date();
  const tomorrow = localDateKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1),
  );
  const soon = !paused && nextCharge <= tomorrow;

  return (
    <Card
      className={`gap-4 p-4 sm:p-5 ${soon ? "ring-2 ring-primary" : ""} ${paused ? "bg-transparent" : ""}`}
    >
      <div className="flex items-start gap-3">
        <BrandLogo subscription={subscription} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-heading text-base font-semibold">
            {subscription.name}
          </h3>
          <p className="truncate text-sm text-muted-foreground">
            {categoryName(t, subscription.category)}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("subs.options", { name: subscription.name })}
            >
              <MoreHorizontal aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto">
            <DropdownMenuItem onClick={() => onEdit(subscription)}>
              <Pencil aria-hidden="true" />
              {t("common.edit")}
            </DropdownMenuItem>
            {!paused && (
              <DropdownMenuItem
                onClick={() => downloadReminders([subscription], i18n)}
              >
                <CalendarPlus aria-hidden="true" />
                {t("reminder.add")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => onTogglePause(subscription)}>
              {paused ? (
                <Play aria-hidden="true" />
              ) : (
                <Pause aria-hidden="true" />
              )}
              {t(paused ? "subs.resume" : "subs.pause")}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onDelete(subscription)}
            >
              <Trash2 aria-hidden="true" />
              {t("common.delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-heading text-2xl font-semibold tabular-nums">
          {money(subscription.price, currency)}
        </p>
        <p className="text-sm text-muted-foreground">
          {cycleName(t, subscription)}
          {subscription.cycle !== "yearly" &&
            ` · ${t("subs.perYear", { amount: money(monthlyEquivalent(subscription) * 12, currency) })}`}
        </p>
      </div>
      <p className="border-t pt-3 text-sm">
        {paused ? (
          <span className="text-muted-foreground">{t("subs.paused")}</span>
        ) : (
          <>
            <span className={soon || trial ? "font-medium text-primary" : ""}>
              {trial
                ? t("subs.trialEnds", { when: relativeDay(nextCharge) })
                : t("subs.renews", { when: relativeDay(nextCharge) })}
            </span>
            <span className="text-muted-foreground"> · {date(nextCharge)}</span>
          </>
        )}
      </p>
      {subscription.notes && (
        <p className="line-clamp-2 text-sm text-muted-foreground">
          {subscription.notes}
        </p>
      )}
    </Card>
  );
}
