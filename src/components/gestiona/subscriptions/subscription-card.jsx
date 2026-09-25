import { useState } from "react";
import { CalendarClock, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import { Card } from "../../ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
import { cycleLabels } from "./catalog";
import { formatDate, formatMoney } from "./format";
import BrandLogo from "./brand-logo";

export default function SubscriptionCard({ subscription, onEdit, onDelete }) {
  const [confirming, setConfirming] = useState(false);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const renewsToday = subscription.nextCharge === today;

  return (
    <Card
      className={`gap-4 p-5 transition-shadow hover:shadow-md ${
        renewsToday
          ? "border-2 border-slate-600/80 ring-1 ring-slate-600/25 dark:border-slate-300/80 dark:ring-slate-300/20"
          : ""
      }`}
    >
      <div className="flex items-start gap-3">
        <BrandLogo subscription={subscription} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-heading font-semibold">
            {subscription.name}
          </h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {subscription.category || "Personalizada"}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Opciones de ${subscription.name}`}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(subscription)}>
              <Pencil />
              Editar
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setConfirming(true)}
            >
              <Trash2 />
              Eliminar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex items-end justify-between gap-2">
        <div>
          <p className="font-heading text-2xl font-semibold tabular-nums">
            {formatMoney(subscription.price, subscription.currency)}
          </p>
          <p className="text-xs text-muted-foreground">
            {cycleLabels[subscription.cycle] ?? "Mensual"}
          </p>
        </div>
        <Badge
          variant="muted"
          className={`gap-1.5 font-normal ${
            renewsToday ? "border-slate-500/50 text-slate-700 dark:text-slate-200" : ""
          }`}
        >
          <CalendarClock className="size-3.5" />
          {renewsToday ? "Hoy · " : ""}
          {formatDate(subscription.nextCharge)}
        </Badge>
      </div>
      {subscription.notes && (
        <p className="truncate border-t pt-3 text-xs text-muted-foreground">
          {subscription.notes}
        </p>
      )}
      {confirming && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-destructive/5 p-3">
          <span className="text-xs">¿Eliminar esta suscripción?</span>
          <div className="flex gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setConfirming(false)}
            >
              No
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => onDelete(subscription.id)}
            >
              Eliminar
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
