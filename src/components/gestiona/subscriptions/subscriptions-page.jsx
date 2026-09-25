import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import {
  getEncryptedObjects,
  saveEncryptedObject,
  deleteEncryptedObject,
} from "../libs/idb";
import { advanceBillingDate, billingDatesInMonth } from "./billing";
import { cycleLabels } from "./catalog";
import SubscriptionDialog from "./subscription-dialog";
import SubscriptionCard from "./subscription-card";
import SubscriptionSummary from "./subscription-summary";
import SpendingChart from "./spending-chart";

const isSubscription = (item) =>
  !["charge", "ticket", "ticket-category", "payment-method"].includes(
    item.recordType,
  ) &&
  typeof item.name === "string" &&
  Number.isFinite(Number(item.price)) &&
  typeof item.nextCharge === "string";

const localDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const todayAtNoon = () => {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return today;
};

export default function SubscriptionsPage({ encryptionKey }) {
  const [subscriptions, setSubscriptions] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [dialogSession, setDialogSession] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let catchingUp = false;
    const loadSubscriptions = async () => {
      if (!encryptionKey || catchingUp) return;
      catchingUp = true;
      try {
        const values = await getEncryptedObjects("objetos", encryptionKey);
        const existingIds = new Set(values.map((value) => value.id));
        const today = todayAtNoon();
        let historyChanged = false;

        for (const subscription of values.filter(isSubscription)) {
          let nextCharge = new Date(`${subscription.nextCharge}T12:00:00`);
          if (Number.isNaN(nextCharge.getTime()) || nextCharge >= today)
            continue;

          const overdueDates = [];
          let advances = 0;
          while (nextCharge < today && advances < 2400) {
            overdueDates.push(nextCharge);
            nextCharge = advanceBillingDate(nextCharge, subscription);
            advances += 1;
          }

          if (
            !overdueDates.length ||
            Number.isNaN(nextCharge.getTime()) ||
            nextCharge < today
          )
            continue;

          const updatedSubscription = {
            ...subscription,
            nextCharge: localDateKey(nextCharge),
          };
          await Promise.all(
            overdueDates.map(async (chargeDate) => {
              const date = localDateKey(chargeDate);
              const id = `charge:${subscription.id}:${date}`;
              if (existingIds.has(id)) return;
              existingIds.add(id);
              const charge = {
                id,
                recordType: "charge",
                subscriptionId: subscription.id,
                subscriptionName: subscription.name,
                paymentMethodId: subscription.paymentMethodId || null,
                amount: subscription.price,
                currency: subscription.currency,
                date,
                status: "estimated",
              };
              await saveEncryptedObject("objetos", charge, encryptionKey);
              values.push(charge);
            }),
          );
          await saveEncryptedObject(
            "objetos",
            updatedSubscription,
            encryptionKey,
          );
          const subscriptionIndex = values.findIndex(
            (value) => value.id === subscription.id,
          );
          values[subscriptionIndex] = updatedSubscription;
          historyChanged = true;
        }

        if (!cancelled) {
          setSubscriptions(values.filter(isSubscription));
          setPaymentMethods(
            values.filter((item) => item.recordType === "payment-method"),
          );
          if (historyChanged)
            setHistoryVersion((version) => version + 1);
          setError("");
          setLoading(false);
        }
      } catch (cause) {
        console.error("No se pudieron descifrar las suscripciones", cause);
        if (!cancelled) {
          setError("No se pudieron leer las suscripciones cifradas.");
          setLoading(false);
        }
      } finally {
        catchingUp = false;
      }
    };
    loadSubscriptions();
    window.addEventListener("gestiona-vault-updated", loadSubscriptions);
    const checkAtMidnight = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1,
      );
      timer = window.setTimeout(() => {
        loadSubscriptions();
        checkAtMidnight();
      }, nextMidnight.getTime() - now.getTime());
    };
    let timer;
    checkAtMidnight();
    const onVisible = () => {
      if (document.visibilityState === "visible") loadSubscriptions();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("gestiona-vault-updated", loadSubscriptions);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [encryptionKey]);

  const visibleSubscriptions = useMemo(
    () =>
      subscriptions
        .filter((subscription) =>
          subscription.name.toLowerCase().includes(query.toLowerCase()),
        )
        .filter(
          (subscription) => filter === "all" || subscription.cycle === filter,
        )
        .sort((a, b) => a.nextCharge.localeCompare(b.nextCharge)),
    [subscriptions, query, filter],
  );

  const refresh = async () => {
    const values = await getEncryptedObjects("objetos", encryptionKey);
    setSubscriptions(values.filter(isSubscription));
    setPaymentMethods(
      values.filter((item) => item.recordType === "payment-method"),
    );
  };
  const save = async (subscription) => {
    const savedSubscription = {
      ...subscription,
      createdAt: subscription.createdAt ?? new Date().toISOString(),
    };
    const existing = await getEncryptedObjects("objetos", encryptionKey);
    await saveEncryptedObject("objetos", savedSubscription, encryptionKey);
    const today = todayAtNoon();
    const occurrences = billingDatesInMonth(
      savedSubscription,
      today.getFullYear(),
      today.getMonth(),
    );
    for (const chargeDate of occurrences.filter((date) => date <= today)) {
      const date = chargeDate.toISOString().slice(0, 10);
      const id = `charge:${savedSubscription.id}:${date}`;
      if (!existing.some((record) => record.id === id))
        await saveEncryptedObject(
          "objetos",
          {
            id,
            recordType: "charge",
            subscriptionId: savedSubscription.id,
            subscriptionName: savedSubscription.name,
            paymentMethodId: savedSubscription.paymentMethodId || null,
            amount: savedSubscription.price,
            currency: savedSubscription.currency,
            date,
            status: "estimated",
          },
          encryptionKey,
        );
    }
    await refresh();
    setHistoryVersion((version) => version + 1);
    setError("");
  };
  const remove = async (id) => {
    try {
      const all = await getEncryptedObjects("objetos", encryptionKey);
      await deleteEncryptedObject("objetos", id, encryptionKey);
      await Promise.all(
        all
          .filter(
            (item) =>
              item.recordType === "charge" &&
              item.subscriptionId === id &&
              new Date(`${item.date}T12:00:00`) > new Date(),
          )
          .map((item) =>
            deleteEncryptedObject("objetos", item.id, encryptionKey),
          ),
      );
      await refresh();
      setHistoryVersion((version) => version + 1);
    } catch (cause) {
      console.error("No se pudo eliminar la suscripción", cause);
      setError("No se pudo eliminar la suscripción.");
    }
  };
  const openCreate = () => {
    setEditing(null);
    setDialogSession((session) => session + 1);
    setDialogOpen(true);
  };
  const openEdit = (subscription) => {
    setEditing(subscription);
    setDialogSession((session) => session + 1);
    setDialogOpen(true);
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-7 p-5 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            Todo lo que se renueva, en un mismo sitio.
          </p>
          <h2 className="mt-1 font-heading text-2xl font-semibold tracking-tight">
            Mis suscripciones
          </h2>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="size-4" />
          Añadir suscripción
        </Button>
      </div>
      <SubscriptionSummary subscriptions={subscriptions} />
      <SpendingChart
        encryptionKey={encryptionKey}
        refreshKey={historyVersion}
        subscriptions={subscriptions}
      />
      <section
        className="flex flex-col gap-4"
        aria-labelledby="subscriptions-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3
              id="subscriptions-heading"
              className="font-heading text-lg font-semibold"
            >
              Tus servicios
            </h3>
            <p className="text-sm text-muted-foreground">
              {subscriptions.length}{" "}
              {subscriptions.length === 1
                ? "suscripción activa"
                : "suscripciones activas"}
            </p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-56">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Buscar…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Buscar suscripciones"
              />
            </div>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-40">
                <SlidersHorizontal className="size-4" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {Object.entries(cycleLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {loading ? (
          <div className="rounded-xl border p-10 text-center text-sm text-muted-foreground">
            Cargando datos cifrados…
          </div>
        ) : visibleSubscriptions.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleSubscriptions.map((subscription) => (
              <SubscriptionCard
                key={subscription.id}
                subscription={subscription}
                onEdit={openEdit}
                onDelete={remove}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
            <span className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Sparkles className="size-6" />
            </span>
            <h4 className="font-heading font-semibold">
              {query || filter !== "all"
                ? "No hay resultados"
                : "Aún no tienes suscripciones"}
            </h4>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {query || filter !== "all"
                ? "Prueba a cambiar la búsqueda o el filtro."
                : "Añade Netflix, Spotify u otro servicio y controla cuándo renueva."}
            </p>
            {!query && filter === "all" && (
              <Button
                className="mt-5 gap-2"
                variant="outline"
                onClick={openCreate}
              >
                <Plus className="size-4" />
                Añadir primera suscripción
              </Button>
            )}
          </div>
        )}
      </section>
      <div className="flex items-start gap-2 rounded-xl border bg-muted/30 p-4 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
        <p>
          Tu información se cifra en este dispositivo con AES-GCM. La clave se
          deriva de tu PIN y no se guarda en el almacenamiento.
        </p>
      </div>
      <SubscriptionDialog
        key={`${dialogSession}-${editing?.id ?? "new"}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSave={save}
        subscription={editing}
        paymentMethods={paymentMethods}
      />
    </main>
  );
}
