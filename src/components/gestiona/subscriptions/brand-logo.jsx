import { useState } from "react";
import { subscriptionCatalog } from "./catalog";

export default function BrandLogo({ subscription, className = "size-11" }) {
  const [failed, setFailed] = useState(false);
  const catalogItem = subscriptionCatalog.find(
    (item) => item.id === subscription.icon,
  );
  const domain = catalogItem?.domain ?? subscription.domain;
  const fallback = subscription.image || catalogItem?.logo;
  const remote = domain
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`
    : null;
  if (remote && !failed)
    return (
      <img
        src={remote}
        alt={`${subscription.name} logo`}
        className={`${className} shrink-0 rounded-xl bg-white object-contain p-1`}
        onError={() => setFailed(true)}
        referrerPolicy="no-referrer"
      />
    );
  if (fallback)
    return (
      <img
        src={fallback}
        alt={`${subscription.name} logo`}
        className={`${className} shrink-0 rounded-xl object-contain`}
      />
    );
  const Icon = catalogItem?.icon;
  return (
    <span
      className={`${className} flex shrink-0 items-center justify-center rounded-xl text-white`}
      style={{ backgroundColor: subscription.color }}
    >
      {Icon ? (
        <Icon className="size-5" />
      ) : (
        <span className="font-semibold">
          {subscription.name.slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  );
}
