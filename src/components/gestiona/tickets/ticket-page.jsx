import { useState } from "react";
import { Plus } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import { Card } from "../../ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { Input } from "../../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { useVault } from "../libs/vault-context";
import ConfirmDialog from "../shared/confirm-dialog";
import EmptyState from "../shared/empty-state";
import PageHeader from "../shared/page-header";
import { listCategories } from "./categories";
import StoreMapPicker from "./store-map-picker";
import TicketDialog from "./ticket-dialog";

function TicketCard({ ticket, category, onOpen }) {
  const { money, date } = useI18n();
  return (
    <button
      type="button"
      className="rounded-2xl text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
      onClick={onOpen}
    >
      <Card className="h-full gap-3 p-3 transition-colors hover:ring-primary">
        <img
          src={ticket.photo}
          alt=""
          className="h-40 w-full rounded-xl bg-muted object-cover"
        />
        <div className="flex items-start justify-between gap-3 px-1">
          <div className="min-w-0">
            <h3 className="truncate font-heading text-base font-semibold">
              {ticket.name}
            </h3>
            <p className="truncate text-sm text-muted-foreground">
              {date(ticket.date)}
              {ticket.store ? ` · ${ticket.store}` : ""}
            </p>
          </div>
          <span className="shrink-0 font-semibold tabular-nums">
            {money(ticket.amount, ticket.currency)}
          </span>
        </div>
        {category && (
          <p className="flex items-center gap-2 px-1 pb-1 text-sm">
            {category.image ? (
              <img
                src={category.image}
                alt=""
                width="16"
                height="16"
                className="size-4 rounded-sm object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="size-2.5 rounded-sm"
                style={{ backgroundColor: category.color }}
              />
            )}
            {category.name}
          </p>
        )}
      </Card>
    </button>
  );
}

function TicketDetails({ ticket, method, onEdit, onDelete, onClose }) {
  const { t, money, date } = useI18n();
  const details = [
    [t("tickets.store"), [ticket.store, ticket.address]],
    [
      t("methods.one"),
      [
        method &&
          `${method.name}${method.last4 ? ` ···· ${method.last4}` : ""}`,
      ],
    ],
    [t("common.notes"), [ticket.notes]],
  ]
    .map(([label, values]) => [label, values.filter(Boolean)])
    .filter(([, values]) => values.length);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="pr-8">{ticket.name}</DialogTitle>
          <DialogDescription>
            {date(ticket.date)} · {money(ticket.amount, ticket.currency)}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-[1.2fr_0.8fr]">
          <img
            src={ticket.photo}
            alt={t("tickets.photo")}
            className="max-h-[60dvh] w-full rounded-xl bg-muted object-contain"
          />
          <div className="flex min-w-0 flex-col gap-4">
            <dl className="grid gap-4">
              {details.map(([label, values]) => (
                <div key={label}>
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  {values.map((value) => (
                    <dd key={value} className="break-words">
                      {value}
                    </dd>
                  ))}
                </div>
              ))}
            </dl>
            {ticket.location && (
              <StoreMapPicker location={ticket.location} interactive={false} />
            )}
            <div className="mt-auto flex flex-wrap gap-2">
              <Button variant="outline" onClick={onEdit}>
                {t("common.edit")}
              </Button>
              <Button variant="destructive" onClick={onDelete}>
                {t("common.delete")}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function TicketPage({ intent }) {
  const { t, money } = useI18n();
  const { tickets, ticketCategories, paymentMethods, preferences, remove } =
    useVault();
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [view, setView] = useState(() => {
    if (intent?.create) return { mode: "form" };
    const ticket = tickets.find(({ id }) => id === intent?.openId);
    return ticket ? { mode: "details", ticket } : null;
  });

  const categories = listCategories(t, ticketCategories);
  const needle = query.trim().toLowerCase();
  const visible = tickets
    .filter(
      (ticket) =>
        `${ticket.name} ${ticket.store ?? ""}`.toLowerCase().includes(needle) &&
        (categoryId === "all" || ticket.categoryId === categoryId),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = visible
    .filter((ticket) => ticket.currency === preferences.currency)
    .reduce((sum, ticket) => sum + Number(ticket.amount), 0);
  const close = () => setView(null);
  const addButton = (
    <Button onClick={() => setView({ mode: "form" })}>
      <Plus aria-hidden="true" />
      {t("tickets.add")}
    </Button>
  );

  return (
    <>
      <PageHeader
        title={t("nav.tickets")}
        description={
          tickets.length > 0 &&
          t("tickets.summary", {
            count: visible.length,
            total: money(total, preferences.currency),
          })
        }
      >
        {tickets.length > 0 && addButton}
      </PageHeader>
      {tickets.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-[1fr_14rem]">
          <Input
            type="search"
            placeholder={t("tickets.search")}
            aria-label={t("tickets.search")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger aria-label={t("common.category")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="overflow-y-auto">
              <SelectItem value="all">{t("tickets.anyCategory")}</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {visible.length ? (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <h2 className="sr-only">{t("nav.tickets")}</h2>
          {visible.map((ticket) => (
            <TicketCard
              key={ticket.id}
              ticket={ticket}
              category={categories.find(({ id }) => id === ticket.categoryId)}
              onOpen={() => setView({ mode: "details", ticket })}
            />
          ))}
        </section>
      ) : tickets.length ? (
        <EmptyState
          title={t("common.noResults")}
          description={t("common.noResultsHint")}
        />
      ) : (
        <EmptyState
          title={t("tickets.empty")}
          description={t("tickets.emptyHint")}
        >
          {addButton}
        </EmptyState>
      )}
      {view?.mode === "form" && (
        <TicketDialog ticket={view.ticket} onClose={close} />
      )}
      {view?.mode === "details" && (
        <TicketDetails
          ticket={view.ticket}
          method={paymentMethods.find(
            ({ id }) => id === view.ticket.paymentMethodId,
          )}
          onEdit={() => setView({ mode: "form", ticket: view.ticket })}
          onDelete={() => setView({ mode: "delete", ticket: view.ticket })}
          onClose={close}
        />
      )}
      {view?.mode === "delete" && (
        <ConfirmDialog
          title={t("tickets.deleteTitle", { name: view.ticket.name })}
          description={t("tickets.deleteDescription")}
          confirmLabel={t("common.delete")}
          onConfirm={() => remove(view.ticket.id)}
          onClose={close}
        />
      )}
    </>
  );
}
