import { useEffect, useState } from "react";
import { Download, WifiOff } from "lucide-react";
import { Button } from "../../ui/button";

export default function PwaInstallCard() {
  const [installPrompt, setInstallPrompt] = useState(
    () => window.gestionaInstallPrompt ?? null,
  );
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const capture = () =>
      setInstallPrompt(window.gestionaInstallPrompt ?? null);
    const installedHandler = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener("gestiona-install-prompt-ready", capture);
    window.addEventListener("appinstalled", installedHandler);
    return () => {
      window.removeEventListener("gestiona-install-prompt-ready", capture);
      window.removeEventListener("appinstalled", installedHandler);
    };
  }, []);
  const install = async () => {
    await installPrompt.prompt();
    await installPrompt.userChoice;
    window.gestionaInstallPrompt = null;
    setInstallPrompt(null);
  };
  return (
    <section className="grid w-full gap-3 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Download className="size-5" />
        </span>
        <div>
          <h3 className="font-heading font-semibold">GestionA en tu móvil</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Instálala en la pantalla de inicio y úsala sin conexión.
          </p>
        </div>
      </div>
      {installPrompt ? (
        <Button className="w-fit gap-2" onClick={install}>
          <Download className="size-4" />
          Instalar GestionA
        </Button>
      ) : (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <WifiOff className="size-4 shrink-0" />
          {installed
            ? "GestionA ya está instalada."
            : "iPhone: Compartir → Añadir a pantalla de inicio. Android: menú del navegador → Instalar aplicación."}
        </p>
      )}
    </section>
  );
}
