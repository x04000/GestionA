import { useState } from "react";
import { Lock, Moon, Plus, ReceiptText, Sun, WalletCards } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { useTheme } from "../../theme-provider";
import { Dialog, DialogContent, DialogTitle } from "../../ui/dialog";
import { Input } from "../../ui/input";
import { useVault } from "../libs/vault-context";
import BrandLogo from "../subscriptions/brand-logo";
import { pages } from "./pages";

const normalize = (text) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export default function CommandPalette({ onClose, onNavigate, onLock }) {
  const { t, money } = useI18n();
  const { theme, setTheme } = useTheme();
  const { subscriptions, tickets, paymentMethods } = useVault();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const dark = theme === "dark";

  const commands = [
    {
      id: "add-subscription",
      label: t("subs.add"),
      icon: Plus,
      run: () => onNavigate("subscriptions", { create: true }),
    },
    {
      id: "add-ticket",
      label: t("tickets.add"),
      icon: Plus,
      run: () => onNavigate("tickets", { create: true }),
    },
    ...pages.map(({ id, icon }) => ({
      id: `page-${id}`,
      label: t(`nav.${id}`),
      icon,
      run: () => onNavigate(id),
    })),
    {
      id: "theme",
      label: t(dark ? "theme.useLight" : "theme.useDark"),
      icon: dark ? Sun : Moon,
      run: () => setTheme(dark ? "light" : "dark"),
    },
    { id: "lock", label: t("app.lock"), icon: Lock, run: onLock },
  ];
  const content = [
    ...subscriptions.map((item) => ({
      id: item.id,
      label: item.name,
      detail: money(item.price, item.currency),
      subscription: item,
      run: () => onNavigate("subscriptions", { editId: item.id }),
    })),
    ...tickets.map((item) => ({
      id: item.id,
      label: item.name,
      detail: money(item.amount, item.currency),
      extra: item.store,
      icon: ReceiptText,
      run: () => onNavigate("tickets", { openId: item.id }),
    })),
    ...paymentMethods.map((item) => ({
      id: item.id,
      label: item.name,
      icon: WalletCards,
      run: () => onNavigate("methods", { openId: item.id }),
    })),
  ];

  const needle = normalize(query.trim());
  const results = (needle ? [...content, ...commands] : commands)
    .filter((item) =>
      normalize(`${item.label} ${item.extra ?? ""}`).includes(needle),
    )
    .slice(0, 12);
  const selected = Math.min(active, results.length - 1);

  const run = (item) => {
    onClose();
    item.run();
  };
  const onKeyDown = (event) => {
    if (!results.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((selected + step + results.length) % results.length);
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      run(results[selected]);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="top-4 translate-y-0 content-start sm:top-24"
      >
        <DialogTitle>{t("palette.title")}</DialogTitle>
        <Input
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-results"
          aria-activedescendant={
            results.length ? `palette-${selected}` : undefined
          }
          aria-label={t("palette.title")}
          placeholder={t("palette.placeholder")}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          autoFocus
        />
        <ul
          id="palette-results"
          role="listbox"
          aria-label={t("palette.title")}
          className="max-h-[55dvh] overflow-y-auto"
        >
          {results.map((item, index) => {
            const Icon = item.icon;
            return (
              <li
                key={item.id}
                id={`palette-${index}`}
                role="option"
                aria-selected={index === selected}
                onPointerMove={() => setActive(index)}
                onClick={() => run(item)}
                className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm aria-selected:bg-sidebar-accent aria-selected:font-medium aria-selected:text-sidebar-accent-foreground"
              >
                {item.subscription ? (
                  <BrandLogo
                    subscription={item.subscription}
                    className="size-6"
                  />
                ) : (
                  <span className="flex size-6 items-center justify-center">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.detail && (
                  <span className="tabular-nums">{item.detail}</span>
                )}
              </li>
            );
          })}
        </ul>
        {!results.length && (
          <p role="status" className="px-3 pb-2 text-sm text-muted-foreground">
            {t("palette.empty", { query: query.trim() })}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
