import { Moon, Sun } from "lucide-react";
import { useI18n } from "../../i18n/use-i18n";
import { useTheme } from "../theme-provider";
import { Button } from "../ui/button";

export default function DarkModeButton({ variant = "outline" }) {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();
  const dark = theme === "dark";
  const label = t(dark ? "theme.useLight" : "theme.useDark");

  return (
    <Button
      type="button"
      variant={variant}
      size="icon"
      aria-label={label}
      title={label}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  );
}
