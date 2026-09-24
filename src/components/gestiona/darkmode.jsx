import { Moon, Sun } from "lucide-react";
import { useTheme } from "../theme-provider";
import { Button } from "../ui/button";

const DarkModeButton = () => {
  const { theme, setTheme } = useTheme();
  const ToogleDarkMode = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <Button
      variant="outline"
      size="icon"
      className="DarkModeButton"
      onClick={ToogleDarkMode}
    >
      {theme === "dark" ? <Moon /> : <Sun />}
    </Button>
  );
};

export default DarkModeButton;
