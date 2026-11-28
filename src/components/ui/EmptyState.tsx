import Link from "next/link";
import { ShoppingBag, Heart, PackageOpen, SearchX, Store } from "lucide-react";

type EmptyVariant = "cart" | "wishlist" | "catalog" | "search" | "orders" | "sellers";

export function EmptyState({
  variant,
  title,
  description,
  actionLabel,
  actionHref,
  secondaryLabel,
  secondaryHref,
}: {
  variant: EmptyVariant;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
}) {
  const Icon =
    variant === "cart"
      ? ShoppingBag
      : variant === "wishlist"
        ? Heart
        : variant === "search"
          ? SearchX
          : variant === "sellers"
            ? Store
            : PackageOpen;

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-14 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface-muted text-accent">
        <Icon className="h-7 w-7 stroke-[1.6]" />
      </div>
      <h3 className="font-serif text-xl font-semibold text-ink">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-muted">
        {description}
      </p>
      {(actionLabel && actionHref) || (secondaryLabel && secondaryHref) ? (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && actionHref && (
            <Link href={actionHref} className="dd-btn-primary">
              {actionLabel}
            </Link>
          )}
          {secondaryLabel && secondaryHref && (
            <Link href={secondaryHref} className="dd-btn-secondary">
              {secondaryLabel}
            </Link>
          )}
        </div>
      ) : null}
    </div>
  );
}
