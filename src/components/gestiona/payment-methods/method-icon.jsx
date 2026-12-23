import {
  Banknote,
  Building2,
  CreditCard,
  Ellipsis,
  Wallet,
} from "lucide-react";
import { methodType } from "./method-types";

const icons = {
  card: CreditCard,
  bank: Building2,
  wallet: Wallet,
  cash: Banknote,
  other: Ellipsis,
};

export default function MethodIcon({ method, className = "size-11" }) {
  const Icon = icons[methodType(method)];
  return (
    <span
      aria-hidden="true"
      className={`${className} flex shrink-0 items-center justify-center overflow-hidden rounded-xl text-white`}
      style={{ backgroundColor: method.color || "#0f766e" }}
    >
      {method.logo ? (
        <img src={method.logo} alt="" className="size-full object-cover" />
      ) : (
        <Icon className="size-1/2" />
      )}
    </span>
  );
}
