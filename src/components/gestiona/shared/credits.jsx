import { Coffee } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";

const KO_FI_URL = "https://ko-fi.com/x04000";

export default function Credits({ className = "" }) {
  const { t } = useI18n();
  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-2 ${className}`}
    >
      <p className="text-xs text-muted-foreground">
        {t("app.madeBy")}{" "}
        <strong className="font-semibold text-foreground">x04000</strong>
      </p>
      <Button asChild variant="outline" size="sm">
        <a href={KO_FI_URL} target="_blank" rel="noopener noreferrer">
          <Coffee className="size-4" aria-hidden="true" />
          {t("app.donate")}
        </a>
      </Button>
    </div>
  );
}
