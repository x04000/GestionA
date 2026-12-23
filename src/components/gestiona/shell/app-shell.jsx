import { useEffect, useState } from "react";
import { CloudOff, Link2, Lock, Menu, RefreshCw, Search } from "lucide-react";
import logo from "../../../assets/brand-logo.webp";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "../../ui/sidebar";
import { TooltipProvider } from "../../ui/tooltip";
import CalendarPage from "../calendar/calendar-page";
import DarkModeButton from "../darkmode";
import { useVault } from "../libs/vault-context";
import OverviewPage from "../overview/overview-page";
import PaymentMethodsPage from "../payment-methods/payment-methods-page";
import SettingsPage from "../settings/settings-page";
import { useDriveSync } from "../settings/use-drive-sync";
import { useDropboxSync } from "../settings/use-dropbox-sync";
import { useFileSync } from "../settings/use-file-sync";
import { BrandBanner } from "../shared/auth-layout";
import Credits from "../shared/credits";
import RestoreDialog from "../shared/restore-dialog";
import VaultGate from "../shared/vault-gate";
import SubscriptionsPage from "../subscriptions/subscriptions-page";
import TicketPage from "../tickets/ticket-page";
import CommandPalette from "./command-palette";
import { pages } from "./pages";
import { useAutoLock } from "./use-auto-lock";

const pageComponents = {
  overview: OverviewPage,
  subscriptions: SubscriptionsPage,
  calendar: CalendarPage,
  tickets: TicketPage,
  methods: PaymentMethodsPage,
  settings: SettingsPage,
};

/** One summary of every sync channel; the one that needs attention wins. */
function describeSync(channels) {
  const connected = channels.filter((item) => item.connected);
  const channel =
    connected.find((item) => !item.authorized || item.error) ?? connected[0];
  if (!channel) return { label: "sync.link", icon: Link2 };
  const busy = channel.syncing;
  if (busy) return { label: "sync.syncing", icon: RefreshCw, busy, channel };
  if (!channel.authorized)
    return { label: "sync.tapToResume", icon: CloudOff, alert: true, channel };
  if (channel.error || channel.pending)
    return { label: "sync.pending", icon: CloudOff, alert: true, channel };
  return { label: "sync.upToDate", icon: RefreshCw, channel };
}

function AppSidebar({ page, onNavigate, sync, onSync }) {
  const { t } = useI18n();
  const { setOpenMobile } = useSidebar();
  const go = (action) => {
    setOpenMobile(false);
    action();
  };
  const SyncIcon = sync.icon;
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="p-3 group-data-[collapsible=icon]:p-2">
        <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
          <img
            src={logo}
            width="256"
            height="260"
            alt=""
            className="size-9 shrink-0 object-contain group-data-[collapsible=icon]:size-8 brand-mark"
          />
          <span className="grid leading-tight group-data-[collapsible=icon]:hidden">
            <span className="font-heading font-semibold">GestionA</span>
            <span className="text-xs text-muted-foreground">
              {t("app.tagline")}
            </span>
          </span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <nav aria-label={t("nav.menu")}>
              <SidebarMenu>
                {pages.map(({ id, icon: Icon }) => (
                  <SidebarMenuItem key={id}>
                    <SidebarMenuButton
                      isActive={page === id}
                      aria-current={page === id ? "page" : undefined}
                      tooltip={t(`nav.${id}`)}
                      onClick={() => go(() => onNavigate(id))}
                    >
                      <Icon aria-hidden="true" />
                      <span>{t(`nav.${id}`)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t p-3 group-data-[collapsible=icon]:p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip={t(sync.label)}
              onClick={() => go(onSync)}
              disabled={sync.busy}
            >
              <SyncIcon
                aria-hidden="true"
                className={sync.busy ? "animate-spin" : ""}
              />
              <span>{t(sync.label)}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <Credits className="pb-1 group-data-[collapsible=icon]:hidden" />
      </SidebarFooter>
    </Sidebar>
  );
}

function AppHeader({ sync, onSync, onSearch, onLock }) {
  const { t } = useI18n();
  return (
    <header className="sticky top-0 z-10 flex h-16 items-center gap-2 border-b bg-background px-4 md:px-6">
      <SidebarTrigger className="hidden md:inline-flex" />
      <BrandBanner className="w-24 sm:w-28" />
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {sync.alert && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSync}
            aria-label={t(sync.label)}
          >
            <CloudOff aria-hidden="true" />
            <span className="hidden sm:inline">{t(sync.label)}</span>
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="lg:w-auto lg:gap-2 lg:border-border lg:px-3"
          onClick={onSearch}
          aria-label={t("palette.title")}
          aria-keyshortcuts="Control+K Meta+K"
        >
          <Search aria-hidden="true" />
          <span className="hidden lg:inline">{t("common.search")}</span>
          <kbd className="hidden font-sans text-xs text-muted-foreground lg:inline">
            Ctrl K
          </kbd>
        </Button>
        <DarkModeButton variant="ghost" />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("app.lock")}
          title={t("app.lock")}
          onClick={onLock}
        >
          <Lock aria-hidden="true" />
        </Button>
      </div>
    </header>
  );
}

function BottomBar({ page, onNavigate }) {
  const { t } = useI18n();
  const { openMobile, setOpenMobile } = useSidebar();
  const primary = pages.filter((item) => item.primary);
  const inMenu = !primary.some((item) => item.id === page);
  const itemClass =
    "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 border-t-2 border-transparent px-1 text-[11px] text-muted-foreground outline-none active:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[current=true]:border-primary data-[current=true]:font-semibold data-[current=true]:text-primary";
  return (
    <nav
      aria-label={t("nav.main")}
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {primary.map(({ id, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={itemClass}
          data-current={page === id}
          aria-current={page === id ? "page" : undefined}
          onClick={() => onNavigate(id)}
        >
          <Icon className="size-5" aria-hidden="true" />
          <span className="max-w-full truncate">{t(`nav.short.${id}`)}</span>
        </button>
      ))}
      <button
        type="button"
        className={itemClass}
        data-current={inMenu}
        aria-expanded={openMobile}
        onClick={() => setOpenMobile(true)}
      >
        <Menu className="size-5" aria-hidden="true" />
        <span className="max-w-full truncate">{t("nav.more")}</span>
      </button>
    </nav>
  );
}

export default function AppShell({
  encryptionKey,
  onKeyChanged,
  onLock,
  onLocalDataCleared,
}) {
  const { t } = useI18n();
  const { preferences } = useVault();
  const [view, setView] = useState({ page: "overview", visit: 0 });
  const [searching, setSearching] = useState(false);
  const dropbox = useDropboxSync(encryptionKey);
  const drive = useDriveSync(encryptionKey);
  const file = useFileSync(encryptionKey);
  useAutoLock(preferences.autoLock, onLock);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !document.querySelector("[role=dialog],[role=alertdialog]")
      ) {
        event.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const navigate = (page, intent = null) => {
    // A new visit remounts the page, so it can act on its intent.
    setView((current) => ({ page, intent, visit: current.visit + 1 }));
    window.scrollTo(0, 0);
  };

  const channels = [dropbox, drive, file];
  const sync = describeSync(channels);
  const onSync = () =>
    sync.channel ? sync.channel.sync() : navigate("settings", { tab: "sync" });
  const conflict = channels.find((item) => item.otherVault);
  const Page = pageComponents[view.page];

  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen>
        <a
          href="#content"
          className="sr-only z-50 rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {t("nav.skip")}
        </a>
        <AppSidebar
          page={view.page}
          onNavigate={navigate}
          sync={sync}
          onSync={onSync}
        />
        <SidebarInset className="min-h-svh min-w-0 md:peer-data-[variant=inset]:mt-0">
          <AppHeader
            sync={sync}
            onSync={onSync}
            onSearch={() => setSearching(true)}
            onLock={onLock}
          />
          <main
            id="content"
            tabIndex={-1}
            className="flex-1 bg-muted/30 pb-24 outline-none md:pb-0"
          >
            <VaultGate>
              <div
                className={`mx-auto flex w-full flex-col gap-6 p-4 sm:p-6 md:p-8 ${view.page === "settings" ? "max-w-3xl" : "max-w-6xl"}`}
              >
                <Page
                  key={`${view.page}-${view.visit}`}
                  intent={view.intent}
                  onNavigate={navigate}
                  {...(view.page === "settings" && {
                    dropbox,
                    drive,
                    file,
                    encryptionKey,
                    onKeyChanged,
                    onLocalDataCleared,
                  })}
                />
              </div>
            </VaultGate>
          </main>
          <BottomBar page={view.page} onNavigate={navigate} />
        </SidebarInset>
        {searching && (
          <CommandPalette
            onClose={() => setSearching(false)}
            onNavigate={navigate}
            onLock={onLock}
          />
        )}
        {conflict && (
          <RestoreDialog
            backup={conflict.otherVault}
            onClose={conflict.dismissOtherVault}
            onRestored={onKeyChanged}
            onCancel={conflict.rejectOtherVault}
          />
        )}
      </SidebarProvider>
    </TooltipProvider>
  );
}
