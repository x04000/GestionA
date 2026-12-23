import { useId } from "react";

export default function SettingsSection({
  title,
  description,
  danger = false,
  children,
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={`grid gap-4 rounded-2xl border bg-card p-5 sm:p-6 ${danger ? "border-destructive/40" : ""}`}
    >
      <div>
        <h2 id={id} className="font-heading font-semibold">
          {title}
        </h2>
        {description && (
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}
