"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Boxes,
  RotateCcw,
  Wallet,
  CreditCard,
  Store,
  UserCheck,
  Settings,
  LogOut,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/Logo";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { SellerStatus } from "@/types/database";

const SELLER_LINKS = [
  { href: "/seller/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/seller/products", label: "Products", icon: Package },
  { href: "/seller/orders", label: "Orders", icon: ShoppingBag },
  { href: "/seller/inventory", label: "Inventory", icon: Boxes },
  { href: "/seller/returns", label: "Returns", icon: RotateCcw },
  { href: "/seller/earnings", label: "Earnings & Ledger", icon: Wallet },
  { href: "/seller/payouts", label: "Payouts", icon: CreditCard },
  { href: "/seller/store", label: "Storefront", icon: Store },
  { href: "/seller/profile", label: "KYC & Profile", icon: UserCheck },
  { href: "/seller/settings", label: "Settings", icon: Settings },
];

export function SellerSidebar({
  storeName,
  storeSlug,
  status,
  isAdmin = false,
}: {
  storeName: string;
  storeSlug: string;
  status: SellerStatus;
  isAdmin?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push("/seller/login");
    router.refresh();
  }

  return (
    <aside className="flex w-full flex-col border-b border-border bg-surface lg:min-h-screen lg:w-64 lg:border-b-0 lg:border-r">
      <div className="border-b border-border p-5">
        <BrandLogo href="/" size="sm" />
        <p className="mt-3 truncate text-sm font-semibold text-ink">{storeName}</p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
              status === "approved"
                ? "bg-emerald-50 text-success"
                : status === "pending_approval"
                  ? "bg-amber-50 text-warning"
                  : "bg-red-50 text-danger"
            }`}
          >
            {status.replaceAll("_", " ")}
          </span>
          {status === "approved" && (
            <Link
              href={`/sellers/${storeSlug}`}
              target="_blank"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
            >
              Store <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </div>
      </div>

      <nav className="flex flex-1 gap-1 overflow-x-auto p-3 lg:flex-col">
        {SELLER_LINKS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? "bg-ink text-white"
                  : "text-ink-muted hover:bg-surface-muted hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-3 space-y-1">
        {isAdmin && (
          <Link
            href="/admin/sellers"
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-accent hover:bg-accent-soft"
          >
            <ShieldCheck className="h-4 w-4" />
            Admin Panel
          </Link>
        )}
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-danger hover:bg-red-50"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
