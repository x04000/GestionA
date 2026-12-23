import { useState } from "react";
import { Plus } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { useVault } from "../libs/vault-context";
import ConfirmDialog from "../shared/confirm-dialog";
import EmptyState from "../shared/empty-state";
import PageHeader from "../shared/page-header";
import MethodChart from "./method-chart";
import MethodDialog from "./method-dialog";
import MethodIcon from "./method-icon";
import { methodType } from "./method-types";

const titleOf = (method) =>
  `${method.name}${method.last4 ? ` ···· ${method.last4}` : ""}`;

export default function PaymentMethodsPage({ intent }) {
  const { t } = useI18n();
  const { paymentMethods, subscriptions, records, save, remove } = useVault();
  const [view, setView] = useState(() => {
    const method = paymentMethods.find(({ id }) => id === intent?.openId);
    return method ? { mode: "details", method } : null;
  });
  const close = () => setView(null);

  const deleteMethod = async (method) => {
    await save(
      ...records
        .filter((record) => record.paymentMethodId === method.id)
        .map((record) => ({ ...record, paymentMethodId: null })),
    );
    await remove(method.id);
  };
  const addButton = (
    <Button onClick={() => setView({ mode: "form" })}>
      <Plus aria-hidden="true" />
      {t("methods.add")}
    </Button>
  );

  return (
    <>
      <PageHeader
        title={t("nav.methods")}
        description={t("methods.description")}
      >
        {paymentMethods.length > 0 && addButton}
      </PageHeader>
      {paymentMethods.length ? (
        <ul className="divide-y rounded-2xl border bg-card">
          {paymentMethods.map((method) => (
            <li
              key={method.id}
              className="flex flex-wrap items-center gap-x-2 p-2 sm:flex-nowrap"
            >
              <button
                type="button"
                onClick={() => setView({ mode: "details", method })}
                className="flex min-h-14 min-w-0 flex-1 basis-60 items-center gap-3 rounded-xl p-2 text-left outline-none hover:bg-muted active:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              >
                <MethodIcon method={method} />
                <span className="min-w-0">
                  <span className="block truncate font-heading font-semibold">
                    {titleOf(method)}
                  </span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {t(`methods.types.${methodType(method)}`)} ·{" "}
                    {t("methods.linked", {
                      count: subscriptions.filter(
                        (item) => item.paymentMethodId === method.id,
                      ).length,
                    })}
                  </span>
                </span>
              </button>
              <div className="ml-auto flex gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setView({ mode: "form", method })}
                >
                  {t("common.edit")}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setView({ mode: "delete", method })}
                >
                  {t("common.delete")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title={t("methods.empty")}
          description={t("methods.emptyHint")}
        >
          {addButton}
        </EmptyState>
      )}
      {view?.mode === "form" && (
        <MethodDialog method={view.method} onClose={close} />
      )}
      {view?.mode === "delete" && (
        <ConfirmDialog
          title={t("methods.deleteTitle", { name: view.method.name })}
          description={t("methods.deleteDescription")}
          confirmLabel={t("common.delete")}
          onConfirm={() => deleteMethod(view.method)}
          onClose={close}
        />
      )}
      {view?.mode === "details" && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) close();
          }}
        >
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle className="pr-8">{titleOf(view.method)}</DialogTitle>
              <DialogDescription>
                {t(`methods.types.${methodType(view.method)}`)}
              </DialogDescription>
            </DialogHeader>
            <MethodChart method={view.method} />
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setView({ mode: "form", method: view.method })}
              >
                {t("common.edit")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
