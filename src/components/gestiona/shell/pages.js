import {
  CalendarDays,
  CreditCard,
  LayoutDashboard,
  ReceiptText,
  Settings2,
  WalletCards,
} from "lucide-react";

/** `primary` pages also get a place in the bottom bar on phones. */
export const pages = [
  { id: "overview", icon: LayoutDashboard, primary: true },
  { id: "subscriptions", icon: CreditCard, primary: true },
  { id: "calendar", icon: CalendarDays, primary: true },
  { id: "tickets", icon: ReceiptText, primary: true },
  { id: "methods", icon: WalletCards },
  { id: "settings", icon: Settings2 },
];
