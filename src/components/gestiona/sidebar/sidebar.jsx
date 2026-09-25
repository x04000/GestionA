import { useCallback, useRef, useState } from "react";
import {
  Cloud,
  CloudOff,
  CreditCard,
  KeyRound,
  LogOut,
  Moon,
  ReceiptText,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sun,
  WalletCards,
} from "lucide-react";
import { Button } from "../../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "../../ui/sidebar";
import { TooltipProvider } from "../../ui/tooltip";
import { useTheme } from "../../theme-provider";
import brandBanner from "../../../assets/GestionABanner.png";
import brandBannerLight from "../../../assets/GestionABannerLight.png";
import SubscriptionsPage from "../subscriptions/subscriptions-page";
import ChangePinForm from "../subscriptions/change-pin-form";
import TicketPage from "../tickets/ticket-page";
import PaymentMethodsPage from "../payment-methods/payment-methods-page";
import RecoverySettings from "../settings/recovery-settings";
import BackupManager from "../settings/backup-manager";
import PwaInstallCard from "../settings/pwa-install-card";
import GoogleDriveSync from "../settings/google-drive-sync";

function MobileMenuTrigger() {
  const { isMobile, toggleSidebar } = useSidebar();
  return isMobile ? (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Abrir menú"
      onClick={toggleSidebar}
    >
      <CreditCard />
    </Button>
  ) : (
    <SidebarTrigger />
  );
}

function AppHeader({ onLogout, syncPending }) {
  const { theme, setTheme } = useTheme();
  return (
    <header className="sticky top-0 z-10 flex h-16 items-center gap-2 border-b bg-background/90 py-0 pl-3 pr-4 backdrop-blur md:pl-4 md:pr-8">
      <MobileMenuTrigger />
      <div className="hidden h-5 w-px bg-border sm:block" />
      <img
        src={brandBanner}
        alt="GestionA"
        className="h-auto w-28 object-contain dark:hidden"
      />
      <img
        src={brandBannerLight}
        alt=""
        aria-hidden="true"
        className="hidden h-auto w-28 object-contain dark:block"
      />
      {syncPending && (
        <span
          role="status"
          title="Tienes datos locales pendientes de sincronizar con Google Drive"
          className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400"
        >
          <CloudOff className="size-4" />
          <span className="hidden sm:inline">
            Datos sin sincronizar en Drive
          </span>
          <span className="sm:hidden">Sin sincronizar</span>
        </span>
      )}
      <div
        className={
          syncPending
            ? "flex items-center gap-2"
            : "ml-auto flex items-center gap-2"
        }
      >
        <Button
          variant="ghost"
          size="icon"
          aria-label="Cambiar tema"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {theme === "dark" ? <Sun /> : <Moon />}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={onLogout}
        >
          <LogOut className="size-4" />
          <span className="hidden sm:inline">Bloquear</span>
        </Button>
      </div>
    </header>
  );
}

export default function GestionASidebar({
  encryptionKey,
  onKeyChanged,
  onLocalDataCleared,
  onLogout,
}) {
  const [activePage, setActivePage] = useState("Suscripciones");
  const [driveConfigPrompt, setDriveConfigPrompt] = useState(false);
  const [driveStatus, setDriveStatus] = useState({
    clientConfigured: false,
    connected: false,
    authorized: false,
    profile: null,
    pending: false,
    syncing: false,
    online: navigator.onLine,
  });
  const driveActions = useRef(null);
  const updateDriveActions = useCallback((actions) => {
    driveActions.current = actions;
  }, []);
  const syncPending = driveStatus.clientConfigured && driveStatus.pending;
  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen>
        <Sidebar collapsible="icon" variant="inset">
          <SidebarHeader className="p-4 group-data-[collapsible=icon]:p-2">
            <div className="flex items-center gap-3 px-1 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:px-0">
              <img
                src="/GestionALogo.png"
                alt=""
                className="size-9 shrink-0 object-contain group-data-[collapsible=icon]:size-8"
              />
              <span className="grid leading-tight group-data-[collapsible=icon]:hidden">
                <span className="font-heading text-sm font-semibold">
                  GestionA
                </span>
                <span className="text-xs text-sidebar-foreground/60">
                  Controla tus gastos
                </span>
              </span>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Espacio personal</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      isActive={activePage === "Suscripciones"}
                      tooltip="Suscripciones"
                      onClick={() => setActivePage("Suscripciones")}
                    >
                      <CreditCard />
                      <span>Suscripciones</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      isActive={activePage === "Tickets"}
                      tooltip="Tickets"
                      onClick={() => setActivePage("Tickets")}
                    >
                      <ReceiptText />
                      <span>Tickets</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      isActive={activePage === "Métodos de pago"}
                      tooltip="Métodos de pago"
                      onClick={() => setActivePage("Métodos de pago")}
                    >
                      <WalletCards />
                      <span>Métodos de pago</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      isActive={activePage === "Ajustes"}
                      tooltip="Ajustes"
                      onClick={() => setActivePage("Ajustes")}
                    >
                      <Settings2 />
                      <span>Ajustes</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="gap-3 p-3 group-data-[collapsible=icon]:gap-2 group-data-[collapsible=icon]:p-2">
            <SidebarSeparator className="mx-auto w-3/4 group-data-[collapsible=icon]:w-8" />
            <div className="grid min-w-0 gap-3 overflow-hidden rounded-xl border bg-gradient-to-br from-background to-muted/60 p-3 group-data-[collapsible=icon]:justify-items-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:border-transparent group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
              <div className="flex min-w-0 items-center gap-2.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-10 shrink-0 overflow-hidden rounded-xl border bg-background p-0 shadow-sm group-data-[collapsible=icon]:size-8"
                  aria-label={
                    driveStatus.authorized
                      ? "Sincronizar Google Drive"
                      : "Autorizar Google Drive"
                  }
                  title={
                    driveStatus.authorized
                      ? "Sincronizar Google Drive"
                      : "Autorizar Google Drive"
                  }
                  onClick={() =>
                    driveStatus.authorized
                      ? driveActions.current?.sync()
                      : driveActions.current?.authorize()
                  }
                >
                  {driveStatus.profile?.picture ? (
                    <img
                      src={driveStatus.profile.picture}
                      alt=""
                      className="size-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <Cloud className="size-4" />
                  )}
                </Button>
                <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                  <p className="truncate text-sm font-semibold">
                    {driveStatus.profile?.name || "Google Drive"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {driveStatus.profile?.email ||
                      (driveStatus.authorized
                        ? "Cuenta autorizada"
                        : driveStatus.connected
                          ? "Vuelve a autorizar"
                          : "Sin conectar")}
                  </p>
                </div>
              </div>
              <div className="grid min-w-0 gap-2 group-data-[collapsible=icon]:hidden">
                <div className="flex min-w-0 items-center gap-1.5 text-[11px]">
                  <span
                    className={`size-1.5 shrink-0 rounded-full ${syncPending ? "bg-amber-500" : driveStatus.authorized ? "bg-emerald-500" : "bg-muted-foreground/50"}`}
                  />
                  <span
                    className={`truncate ${syncPending ? "font-medium text-amber-700 dark:text-amber-400" : "text-muted-foreground"}`}
                  >
                    {syncPending
                      ? "Cambios pendientes"
                      : driveStatus.authorized
                        ? "Drive sincronizado"
                        : driveStatus.connected
                          ? "Necesita autorización"
                          : "Sin conectar"}
                  </span>
                </div>
                {driveStatus.lastSync && (
                  <p className="truncate text-[10px] text-muted-foreground">
                    Última sync: {driveStatus.lastSync}
                  </p>
                )}
                {driveStatus.authorized ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 w-full min-w-0 justify-center gap-1.5 px-2"
                      onClick={() => driveActions.current?.sync()}
                      disabled={!driveStatus.online || driveStatus.syncing}
                    >
                      {driveStatus.syncing ? (
                        <RefreshCw className="size-3.5 shrink-0 animate-spin" />
                      ) : (
                        <Cloud className="size-3.5 shrink-0" />
                      )}
                      <span className="truncate">
                        {driveStatus.syncing
                          ? "Sincronizando…"
                          : "Sincronizar ahora"}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 w-full min-w-0 justify-center gap-1.5 px-2 text-muted-foreground"
                      onClick={() => driveActions.current?.disconnect()}
                    >
                      <CloudOff className="size-3.5 shrink-0" />
                      <span className="truncate">Desconectar Drive</span>
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 w-full min-w-0 justify-center gap-1.5 px-2"
                    onClick={() => driveActions.current?.authorize()}
                    disabled={!driveStatus.online}
                  >
                    <Cloud className="size-3.5 shrink-0" />
                    <span className="truncate">
                      {driveStatus.connected
                        ? "Volver a autorizar"
                        : "Conectar Google Drive"}
                    </span>
                  </Button>
                )}
              </div>
            </div>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton size="lg" className="h-auto py-2">
                  <span className="flex size-8 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                    <ShieldCheck className="size-4" />
                  </span>
                  <span className="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                    <span className="text-sm font-medium">
                      Datos protegidos
                    </span>
                    <span className="text-xs text-sidebar-foreground/60">
                      Cifrado local
                    </span>
                  </span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset className="min-h-svh bg-muted/30 md:peer-data-[variant=inset]:mt-0">
          <AppHeader onLogout={onLogout} syncPending={syncPending} />
          {activePage === "Suscripciones" ? (
            <SubscriptionsPage encryptionKey={encryptionKey} />
          ) : activePage === "Tickets" ? (
            <TicketPage encryptionKey={encryptionKey} />
          ) : activePage === "Métodos de pago" ? (
            <PaymentMethodsPage encryptionKey={encryptionKey} />
          ) : (
            <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 p-5 md:p-8">
              <div>
                <h2 className="font-heading text-2xl font-semibold">Ajustes</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Privacidad, seguridad y backups locales.
                </p>
              </div>
              <div className="rounded-xl border bg-card p-5">
                <div className="flex items-start gap-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                    <ShieldCheck className="size-4" />
                  </span>
                  <div>
                    <h3 className="font-medium">Cifrado local</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Los tickets, las fotos y las suscripciones están cifrados
                      con una clave maestra protegida por tu PIN.
                    </p>
                  </div>
                </div>
              </div>
              <ChangePinForm onKeyChanged={onKeyChanged} />
              <RecoverySettings />
              <BackupManager
                encryptionKey={encryptionKey}
                onKeyChanged={onKeyChanged}
              />
              <PwaInstallCard />
            </main>
          )}
          <GoogleDriveSync
            encryptionKey={encryptionKey}
            onKeyChanged={onKeyChanged}
            onLocalDataCleared={onLocalDataCleared}
            onDriveStatusChange={setDriveStatus}
            onDriveActionsChange={updateDriveActions}
            onClientIdMissing={() => setDriveConfigPrompt(true)}
            active={activePage === "Ajustes"}
          />
          <Dialog open={driveConfigPrompt} onOpenChange={setDriveConfigPrompt}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <span className="mb-1 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <KeyRound className="size-5" />
                </span>
                <DialogTitle>Configura Google Drive</DialogTitle>
                <DialogDescription>
                  Para conectar tu cuenta, primero guarda el ID de cliente OAuth de Google. Se almacena cifrado en este dispositivo.
                </DialogDescription>
              </DialogHeader>
              <div className="rounded-xl border bg-muted/30 p-3 text-sm">
                <p className="font-medium">Ve a Ajustes → Sincronización con Google Drive</p>
                <p className="mt-1 text-muted-foreground">Allí podrás introducir y guardar el ID antes de volver a conectar.</p>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDriveConfigPrompt(false)}>Ahora no</Button>
                <Button type="button" onClick={() => { setDriveConfigPrompt(false); setActivePage("Ajustes"); }}>Ir a ajustes</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
