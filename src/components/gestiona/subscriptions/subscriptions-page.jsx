import { useState } from "react";
import { CalendarPlus, Plus } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { downloadReminders } from "../libs/ics";
import { useVault } from "../libs/vault-context";
import ConfirmDialog from "../shared/confirm-dialog";
import EmptyState from "../shared/empty-state";
import PageHeader from "../shared/page-header";
import {
  billingDatesInMonth,
  catchUp,
  chargeFor,
  localDateKey,
  monthlyEquivalent,
} from "./billing";
import { cycles } from "./catalog";
import SubscriptionCard from "./subscription-card";
import SubscriptionDialog from "./subscription-dialog";

const sorters = {
  date: (a, b) => a.nextCharge.localeCompare(b.nextCharge),
  price: (a, b) => monthlyEquivalent(b) - monthlyEquivalent(a),
  name: (a, b) => a.name.localeCompare(b.name),
};

export default function SubscriptionsPage({ intent }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { subscriptions, charges, paymentMethods, save, remove } = useVault();
  const [query, setQuery] = useState("");
  const [cycle, setCycle] = useState("all");
  const [sort, setSort] = useState("date");
  const [editing, setEditing] = useState(() => {
    if (intent?.create) return { subscription: null };
    const subscription = subscriptions.find(({ id }) => id === intent?.editId);
    return subscription ? { subscription } : null;
  });
  const [deleting, setDeleting] = useState(null);
  const [error, setError] = useState("");

  const active = subscriptions.filter((item) => !item.paused);
  const filtering = query !== "" || cycle !== "all";
  const visible = subscriptions
    .filter(
      (item) =>
        item.name.toLowerCase().includes(query.trim().toLowerCase()) &&
        (cycle === "all" || item.cycle === cycle),
    )
    .sort(sorters[sort]);
  const groups = [
    { id: "active", items: visible.filter((item) => !item.paused) },
    {
      id: "paused",
      title: t("subs.pausedTitle"),
      items: visible.filter((item) => item.paused),
    },
  ].filter((group) => group.items.length);

  const saveSubscription = async (subscription) => {
    const now = new Date();
    const today = localDateKey(now);
    const known = new Set(charges.map((charge) => charge.id));
    const record = {
      ...subscription,
      createdAt: subscription.createdAt ?? now.toISOString(),
    };
    const due = billingDatesInMonth(record, now.getFullYear(), now.getMonth())
      .map((date) => chargeFor(record, localDateKey(date)))
      .filter((charge) => charge.date <= today && !known.has(charge.id));
    // A date in the past moves on to the next renewal straight away.
    await save(catchUp(record)?.subscription ?? record, ...due);
  };

  const togglePause = async (subscription) => {
    setError("");
    try {
      // Resuming skips the renewals that passed while it was paused.
      const resumed = { ...subscription, paused: false };
      await save(
        subscription.paused
          ? (catchUp(resumed)?.subscription ?? resumed)
          : { ...subscription, paused: true },
      );
    } catch (cause) {
      console.error(cause);
      setError(t("common.actionError"));
    }
  };

  return (
    <>
      <PageHeader
        title={t("nav.subscriptions")}
        description={t("subs.active", { count: active.length })}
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
        <Button onClick={() => setEditing({ subscription: null })}>
          <Plus aria-hidden="true" />
          {t("subs.add")}
        </Button>
      </PageHeader>
      {subscriptions.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_12rem_12rem]">
          <Input
            className="col-span-2 sm:col-span-1"
            type="search"
            placeholder={t("common.search")}
            aria-label={t("subs.search")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Select value={cycle} onValueChange={setCycle}>
            <SelectTrigger aria-label={t("subs.cycle")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("subs.anyCycle")}</SelectItem>
              {cycles.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`cycles.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger aria-label={t("subs.sort")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.keys(sorters).map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`subs.sortBy.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {groups.map((group) => (
        <section key={group.id} className="grid gap-3">
          <h2
            className={
              group.title ? "font-heading text-lg font-semibold" : "sr-only"
            }
          >
            {group.title ?? t("nav.subscriptions")}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {group.items.map((subscription) => (
              <SubscriptionCard
                key={subscription.id}
                subscription={subscription}
                onEdit={() => setEditing({ subscription })}
                onDelete={setDeleting}
                onTogglePause={togglePause}
              />
            ))}
          </div>
        </section>
      ))}
      {!visible.length &&
        (filtering ? (
          <EmptyState
            title={t("common.noResults")}
            description={t("common.noResultsHint")}
          />
        ) : (
          <EmptyState title={t("subs.empty")} description={t("subs.emptyHint")}>
            <Button onClick={() => setEditing({ subscription: null })}>
              <Plus aria-hidden="true" />
              {t("subs.add")}
            </Button>
          </EmptyState>
        ))}
      {editing && (
        <SubscriptionDialog
          subscription={editing.subscription}
          paymentMethods={paymentMethods}
          onSave={saveSubscription}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={t("subs.deleteTitle", { name: deleting.name })}
          description={t("subs.deleteDescription")}
          confirmLabel={t("common.delete")}
          onConfirm={() => remove(deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
