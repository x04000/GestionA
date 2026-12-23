import { useState } from "react";
import { subscriptionCatalog } from "./catalog";

/** Decorative: always shown next to the name of the service. */
export default function BrandLogo({ subscription, className = "size-11" }) {
  const [failed, setFailed] = useState(false);
  const catalogItem = subscriptionCatalog.find(
    (item) => item.id === subscription.icon || item.id === subscription.id,
  );
  const domain = catalogItem?.domain ?? subscription.domain;
  const fallback = subscription.image || catalogItem?.logo;
  const remote =
    domain && !subscription.image && !failed
      ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`
      : null;
  if (remote || fallback)
    return (
      <img
        src={remote ?? fallback}
        width="44"
        height="44"
        alt=""
        className={`${className} shrink-0 rounded-[28%] object-contain ${remote ? "bg-white p-0.5 ring-1 ring-foreground/10" : ""}`}
        onError={() => setFailed(true)}
        referrerPolicy="no-referrer"
      />
    );
  const Icon = catalogItem?.id === "custom" ? null : catalogItem?.icon;
  return (
    <span
      aria-hidden="true"
      className={`${className} flex shrink-0 items-center justify-center rounded-[28%] text-white`}
      style={{ backgroundColor: subscription.color }}
    >
      {Icon ? (
        <Icon className="size-1/2" />
      ) : (
        <span className="text-[0.8em] font-semibold">
          {(subscription.name || "+").slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  );
}
