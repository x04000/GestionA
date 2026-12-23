import { useI18n } from "../../../i18n/use-i18n";
import { useVault } from "../libs/vault-context";

/** Loading and error states shared by every page that reads the vault. */
export default function VaultGate({ children }) {
  const { t } = useI18n();
  const { status } = useVault();
  if (status === "ready") return children;
  return status === "error" ? (
    <div
      role="alert"
      className="m-5 rounded-xl border border-destructive/30 bg-destructive/5 p-5 text-sm md:m-8"
    >
      <p className="font-medium text-destructive">{t("vault.error")}</p>
      <p className="mt-1 text-muted-foreground">{t("vault.errorHint")}</p>
    </div>
  ) : (
    <p
      role="status"
      className="py-24 text-center text-sm text-muted-foreground"
    >
      {t("vault.loading")}
    </p>
  );
}
