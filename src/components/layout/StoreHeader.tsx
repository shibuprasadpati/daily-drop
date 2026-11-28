"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  Menu,
  X,
  ChevronDown,
  Store,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/Logo";
import type { CategoryRecord } from "@/types/database";

interface HeaderUserSummary {
  email: string;
  fullName: string;
  isAdmin: boolean;
  isSeller: boolean;
}

interface SearchSuggestion {
  type: "product" | "category" | "brand" | "seller";
  label: string;
  href: string;
  sublabel?: string;
}

export function StoreHeader({
  announcement,
  categories,
  user,
  cartCount = 0,
  wishlistCount = 0,
}: {
  announcement: string;
  categories: CategoryRecord[];
  user: HeaderUserSummary | null;
  cartCount?: number;
  wishlistCount?: number;
}) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const rootCategories = categories.filter((c) => !c.parent_id).slice(0, 8);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search/suggestions?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const json = (await res.json()) as { suggestions?: SearchSuggestion[] };
          setSuggestions(json.suggestions ?? []);
          setShowSuggestions(true);
        }
      } catch {
        // Abort or network error ignored gracefully
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setShowSuggestions(false);
    if (trimmed) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/products");
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-md">
      {/* Announcement Bar */}
      <div className="bg-ink px-4 py-2 text-center text-xs font-medium tracking-wide text-white/95">
        <div className="dd-container flex flex-wrap items-center justify-between gap-2">
          <span className="mx-auto sm:mx-0">{announcement}</span>
          <div className="hidden items-center gap-4 text-[11px] text-white/80 sm:flex">
            <Link href="/seller/register" className="hover:text-white">
              Sell on Daily Drop
            </Link>
            <span>·</span>
            <Link href="/account/orders" className="hover:text-white">
              Track Order
            </Link>
          </div>
        </div>
      </div>

      {/* Main Header Row */}
      <div className="dd-container flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex rounded-lg p-2 text-ink hover:bg-surface-muted lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <BrandLogo showTagline={false} />
        </div>

        {/* Predictive Search Bar (Desktop) */}
        <div ref={searchBoxRef} className="relative hidden max-w-xl flex-1 md:block">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              placeholder="Search products, brands, categories or sellers..."
              aria-label="Search products"
              className="w-full rounded-full border border-border bg-surface-muted/70 py-2 pl-10 pr-20 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:bg-surface focus:outline-none"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-ink px-3.5 py-1 text-xs font-medium text-white transition-colors hover:bg-accent"
            >
              Search
            </button>
          </form>

          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-xl border border-border bg-surface shadow-card">
              <ul className="divide-y divide-border/60">
                {suggestions.map((item, idx) => (
                  <li key={`${item.type}-${idx}`}>
                    <Link
                      href={item.href}
                      onClick={() => setShowSuggestions(false)}
                      className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-surface-muted"
                    >
                      <div>
                        <span className="font-medium text-ink">{item.label}</span>
                        {item.sublabel && (
                          <span className="ml-2 text-xs text-ink-muted">
                            {item.sublabel}
                          </span>
                        )}
                      </div>
                      <span className="rounded bg-surface-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                        {item.type}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Action Icons */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {user?.isAdmin && (
            <Link
              href="/admin"
              className="hidden items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted lg:inline-flex"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-accent" />
              Admin
            </Link>
          )}
          {user?.isSeller && (
            <Link
              href="/seller/dashboard"
              className="hidden items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted lg:inline-flex"
            >
              <Store className="h-3.5 w-3.5 text-accent" />
              Seller Panel
            </Link>
          )}
          <Link
            href="/wishlist"
            aria-label="Wishlist"
            className="relative inline-flex items-center justify-center rounded-lg p-2 text-ink hover:bg-surface-muted"
          >
            <Heart className="h-5 w-5" />
            {wishlistCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">
                {wishlistCount}
              </span>
            )}
          </Link>
          <Link
            href="/cart"
            aria-label="Shopping cart"
            className="relative inline-flex items-center justify-center rounded-lg p-2 text-ink hover:bg-surface-muted"
          >
            <ShoppingBag className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[10px] font-semibold text-white">
                {cartCount}
              </span>
            )}
          </Link>
          <Link
            href={user ? "/account" : "/login"}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-ink hover:bg-surface-muted"
          >
            <User className="h-5 w-5" />
            <span className="hidden sm:inline">
              {user ? user.fullName?.split(" ")[0] || "Account" : "Sign In"}
            </span>
          </Link>
        </div>
      </div>

      {/* Desktop Category Mega Menu Bar */}
      <nav
        aria-label="Primary categories"
        className="hidden border-t border-border/70 bg-surface lg:block"
        onMouseLeave={() => setMegaOpen(false)}
      >
        <div className="dd-container relative flex h-11 items-center gap-6 text-sm">
          <button
            type="button"
            onMouseEnter={() => setMegaOpen(true)}
            onClick={() => setMegaOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 font-medium text-ink hover:text-accent"
          >
            All Categories
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          <Link href="/products" className="text-ink-muted hover:text-ink">
            Shop All
          </Link>
          <Link
            href="/products?sort=newest"
            className="text-ink-muted hover:text-ink"
          >
            New Arrivals
          </Link>
          <Link
            href="/products?discounted=true"
            className="text-ink-muted hover:text-ink"
          >
            Special Offers
          </Link>
          {rootCategories.slice(0, 6).map((cat) => (
            <Link
              key={cat.id}
              href={`/categories/${cat.slug}`}
              className="truncate text-ink-muted hover:text-ink"
            >
              {cat.name}
            </Link>
          ))}

          {/* Mega Menu Dropdown */}
          {megaOpen && (
            <div className="absolute left-0 right-0 top-full z-50 border-t border-border bg-surface p-6 shadow-card">
              {categories.length === 0 ? (
                <div className="flex items-center justify-between text-sm text-ink-muted">
                  <span>
                    Categories will appear here once configured by the marketplace administrator.
                  </span>
                  <Link href="/products" className="inline-flex items-center gap-1 font-medium text-accent">
                    Browse Catalog <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-6">
                  {rootCategories.map((root) => {
                    const children = categories.filter(
                      (c) => c.parent_id === root.id
                    );
                    return (
                      <div key={root.id}>
                        <Link
                          href={`/categories/${root.slug}`}
                          onClick={() => setMegaOpen(false)}
                          className="font-semibold text-ink hover:text-accent"
                        >
                          {root.name}
                        </Link>
                        {children.length > 0 && (
                          <ul className="mt-2 space-y-1.5">
                            {children.slice(0, 6).map((sub) => (
                              <li key={sub.id}>
                                <Link
                                  href={`/categories/${sub.slug}`}
                                  onClick={() => setMegaOpen(false)}
                                  className="text-xs text-ink-muted hover:text-ink"
                                >
                                  {sub.name}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Mobile Search Bar */}
      <div className="border-t border-border/70 px-4 py-2 md:hidden">
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Daily Drop..."
            aria-label="Search products on mobile"
            className="w-full rounded-full border border-border bg-surface-muted/70 py-1.5 pl-9 pr-4 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none"
          />
        </form>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col bg-surface shadow-card">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <BrandLogo showTagline={false} size="sm" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <div className="space-y-1">
                <Link
                  href="/products"
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  Shop All Products
                </Link>
                <Link
                  href="/products?sort=newest"
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  New Arrivals
                </Link>
                <Link
                  href="/products?discounted=true"
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  Special Offers
                </Link>
              </div>

              {rootCategories.length > 0 && (
                <div className="mt-6">
                  <p className="px-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Categories
                  </p>
                  <div className="mt-2 space-y-1">
                    {rootCategories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/categories/${cat.slug}`}
                        onClick={() => setMobileOpen(false)}
                        className="block rounded-lg px-3 py-2 text-sm text-ink-muted hover:bg-surface-muted hover:text-ink"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-6 border-t border-border pt-4 space-y-1">
                <Link
                  href={user ? "/account" : "/login"}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  {user ? "My Account" : "Sign In / Register"}
                </Link>
                <Link
                  href={user?.isSeller ? "/seller/dashboard" : "/seller/register"}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-accent hover:bg-accent-soft"
                >
                  {user?.isSeller ? "Seller Dashboard" : "Become a Seller"}
                </Link>
                {user?.isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="block rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-surface-muted"
                  >
                    Admin Dashboard
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
