import Link from "next/link";

export function BrandLogo({
  showTagline = false,
  href = "/",
  size = "md",
}: {
  showTagline?: boolean;
  href?: string;
  size?: "sm" | "md" | "lg";
}) {
  const titleSize =
    size === "lg" ? "text-2xl" : size === "sm" ? "text-lg" : "text-xl";

  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-white transition-colors group-hover:bg-accent">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 3C12 3 6 9.8 6 14.2C6 17.5 8.7 20 12 20C15.3 20 18 17.5 18 14.2C18 9.8 12 3 12 3Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 14.5C9.5 16 10.6 17.2 12 17.2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={`font-serif font-semibold tracking-tight text-ink ${titleSize}`}>
          Daily Drop
        </span>
        {showTagline && (
          <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted">
            Discover More. Shop Better.
          </span>
        )}
      </span>
    </Link>
  );
}
