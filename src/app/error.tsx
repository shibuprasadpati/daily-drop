"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <div className="dd-card max-w-md p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">
          Daily Drop
        </p>
        <h1 className="mt-2 font-serif text-2xl font-semibold text-ink">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          {error.message || "An unexpected error occurred while loading this page."}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={reset} className="dd-btn-primary">
            Try Again
          </button>
          <Link href="/" className="dd-btn-secondary">
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
