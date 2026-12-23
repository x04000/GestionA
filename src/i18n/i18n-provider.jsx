import { useEffect, useState } from "react";
import { loadLanguage, rememberLanguage } from "./core";
import { I18nContext } from "./use-i18n";

export function I18nProvider({ initial, children }) {
  const [i18n, setI18n] = useState(initial);

  useEffect(() => {
    document.documentElement.lang = i18n.lang;
  }, [i18n.lang]);

  const setLanguage = async (code) => {
    const next = await loadLanguage(code);
    rememberLanguage(code);
    setI18n(next);
  };

  return (
    <I18nContext.Provider value={{ ...i18n, setLanguage }}>
      {children}
    </I18nContext.Provider>
  );
}
