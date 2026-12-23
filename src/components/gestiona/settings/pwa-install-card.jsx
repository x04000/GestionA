import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import SettingsSection from "./settings-section";

export default function PwaInstallCard() {
  const { t } = useI18n();
  const [installPrompt, setInstallPrompt] = useState(
    () => window.gestionaInstallPrompt ?? null,
  );
  const [installed, setInstalled] = useState(
    () => window.matchMedia("(display-mode: standalone)").matches,
  );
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
    <SettingsSection
      title={t("install.title")}
      description={t("install.description")}
    >
      {installPrompt ? (
        <Button className="w-fit" onClick={install}>
          <Download aria-hidden="true" />
          {t("install.action")}
        </Button>
      ) : installed ? (
        <p className="text-sm">{t("install.done")}</p>
      ) : (
        <ul className="grid gap-1 text-sm">
          <li>{t("install.ios")}</li>
          <li>{t("install.android")}</li>
        </ul>
      )}
    </SettingsSection>
  );
}
