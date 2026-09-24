import { useState } from "react"
import { CreditCard, LogOut, Moon, ReceiptText, Settings2, ShieldCheck, Sun, Wallet } from "lucide-react"
import { Button } from "../../ui/button"
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarSeparator, SidebarTrigger, useSidebar } from "../../ui/sidebar"
import { TooltipProvider } from "../../ui/tooltip"
import { useTheme } from "../../theme-provider"
import SubscriptionsPage from "../subscriptions/subscriptions-page"
import ChangePinForm from "../subscriptions/change-pin-form"
import TicketPage from "../tickets/ticket-page"

function MobileMenuTrigger() {
  const { isMobile, toggleSidebar } = useSidebar()
  if (!isMobile) return <SidebarTrigger className="-ml-1" />
  return <Button variant="ghost" size="icon-sm" aria-label="Abrir menú" onClick={toggleSidebar}><CreditCard /></Button>
}

function AppHeader({ onLogout }) {
  const { theme, setTheme } = useTheme()
  return <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur md:px-8">
    <MobileMenuTrigger /><div className="hidden h-5 w-px bg-border sm:block" /><h1 className="font-heading text-sm font-semibold">Control de suscripciones</h1>
    <div className="ml-auto flex items-center gap-2"><Button variant="ghost" size="icon" aria-label="Cambiar tema" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? <Sun /> : <Moon />}</Button><Button variant="outline" size="sm" className="gap-2" onClick={onLogout}><LogOut className="size-4" /><span className="hidden sm:inline">Bloquear</span></Button></div>
  </header>
}

export default function GestionASidebar({ encryptionKey, onKeyChanged, onLogout }) {
  const [activePage, setActivePage] = useState("Suscripciones")
  return <TooltipProvider><SidebarProvider defaultOpen>
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="p-4"><div className="flex items-center gap-3 px-1 py-2"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground"><Wallet className="size-5" /></span><span className="grid leading-tight group-data-[collapsible=icon]:hidden"><span className="font-heading text-sm font-semibold">GestionA</span><span className="text-xs text-sidebar-foreground/60">Controla tus gastos</span></span></div></SidebarHeader>
      <SidebarContent><SidebarGroup><SidebarGroupLabel>Espacio personal</SidebarGroupLabel><SidebarGroupContent><SidebarMenu>
        <SidebarMenuItem><SidebarMenuButton isActive={activePage === "Suscripciones"} tooltip="Suscripciones" onClick={() => setActivePage("Suscripciones")}><CreditCard /><span>Suscripciones</span></SidebarMenuButton></SidebarMenuItem>
      <SidebarMenuItem><SidebarMenuButton isActive={activePage === "Tickets"} tooltip="Tickets" onClick={() => setActivePage("Tickets")}><ReceiptText /><span>Tickets</span></SidebarMenuButton></SidebarMenuItem>
      <SidebarMenuItem><SidebarMenuButton isActive={activePage === "Ajustes"} tooltip="Ajustes" onClick={() => setActivePage("Ajustes")}><Settings2 /><span>Ajustes</span></SidebarMenuButton></SidebarMenuItem>
      </SidebarMenu></SidebarGroupContent></SidebarGroup></SidebarContent>
      <SidebarFooter className="p-3"><SidebarSeparator /><SidebarMenu><SidebarMenuItem><SidebarMenuButton size="lg" className="h-auto py-2"><span className="flex size-8 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600"><ShieldCheck className="size-4" /></span><span className="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden"><span className="text-sm font-medium">Datos protegidos</span><span className="text-xs text-sidebar-foreground/60">Cifrado local</span></span></SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarFooter>
    </Sidebar>
    <SidebarInset className="min-h-svh bg-muted/30"><AppHeader onLogout={onLogout} />
      {activePage === "Suscripciones" ? <SubscriptionsPage encryptionKey={encryptionKey} /> : activePage === "Tickets" ? <TicketPage encryptionKey={encryptionKey} /> : <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 p-5 md:p-8">
        <div><h2 className="font-heading text-2xl font-semibold">Ajustes</h2><p className="mt-1 text-sm text-muted-foreground">Privacidad y sesión de GestionA.</p></div>
        <div className="rounded-xl border bg-card p-5"><div className="flex items-start gap-3"><span className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600"><ShieldCheck className="size-4" /></span><div><h3 className="font-medium">Cifrado local</h3><p className="mt-1 text-sm text-muted-foreground">Tus datos se cifran con AES-GCM; la clave deriva de tu PIN y solo vive en memoria durante la sesión.</p></div></div></div>
        <ChangePinForm currentKey={encryptionKey} onKeyChanged={onKeyChanged} />
        <Button variant="outline" className="w-fit gap-2" onClick={onLogout}><LogOut className="size-4" />Bloquear la aplicación</Button>
      </main>}
    </SidebarInset>
  </SidebarProvider></TooltipProvider>
}
