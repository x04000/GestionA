import { createContext, useContext } from "react";

export const VaultContext = createContext(null);
export const useVault = () => useContext(VaultContext);

export const PREFERENCES_ID = "setting:preferences";
export const defaultPreferences = { currency: "EUR", budget: 0, autoLock: 0 };
export const currencies = [
  "EUR",
  "USD",
  "GBP",
  "JPY",
  "CNY",
  "RUB",
  "BRL",
  "CHF",
  "MXN",
  "ARS",
  "COP",
  "CLP",
];
