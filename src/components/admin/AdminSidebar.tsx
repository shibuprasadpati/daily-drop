"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Users,
  Store,
  ShoppingBag,
  RotateCcw,
  FolderTree,
  Award,
  Image as ImageIcon,
  Ticket,
  Percent,
  Wallet,
  Settings,
  BarChart3,
  ClipboardList,
  ArrowLeft,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/Logo";
import type { AdminPermission } from "@/types/database";

const ADMIN_NAV: Array<{
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  perm?: AdminPermission;
}> = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/products", label: "Products & Approvals", icon: Package, perm: "catalog_manager" },
  { href: "/admin/sellers", label: "Sellers & KYC", icon: Store, perm: "seller_manager" },
  { href: "/admin/orders", label: "Orders & Split", icon: ShoppingBag, perm: "order_manager" },
  { href: "/admin/returns", label: "Returns & Refunds", icon: RotateCcw, perm: "order_manager" },
  { href: "/admin/categories", label: "Categories", icon: FolderTree, perm: "catalog_manager" },
  { href: "/admin/brands", label: "Brands & Suppliers", icon: Award, perm: "catalog_manager" },
  { href: "/admin/banners", label: "Banners", icon: ImageIcon, perm: "marketing_manager" },
  { href: "/admin/coupons", label: "Coupons", icon: Ticket, perm: "marketing_manager" },
  { href: "/admin/commissions", label: "Commissions", icon: Percent, perm: "finance_manager" },
  { href: "/admin/payouts", label: "Seller Payouts", icon: Wallet, perm: "finance_manager" },
  { href: "/admin/customers", label: "Customers", icon: Users, perm: "support_manager" },
  { href: "/admin/reports", label: "Reports & Analytics", icon: BarChart3, perm: "finance_manager" },
  { href: "/admin/settings", label: "Platform Settings", icon: Settings, perm: "settings_manager" },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: ClipboardList },
];

export function AdminSidebar({
  permissions,
  email,
}: {
  permissions: AdminPermission[];
  email: string;
}) {
  const pathname = usePathname();
  const isSuper = permissions.includes("super_admin");

  const visibleNav = ADMIN_NAV.filter(
    (item) => !item.perm || isSuper || permissions.includes(item.perm)
  );

  return (
    <aside className="flex w-full flex-col border-b border-border bg-surface lg:min-h-screen lg:w-64 lg:border-b-0 lg:border-r">
      <div className="border-b border-border p-5">
        <BrandLogo href="/" size="sm" />
        <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-accent">
          Admin Control Center
        </p>
        <p className="mt-0.5 truncate text-[11px] text-ink-muted">{email}</p>
      </div>

      <nav className="flex flex-1 gap-1 overflow-x-auto p-3 lg:flex-col">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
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

      <div className="border-t border-border p-3">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Storefront
        </Link>
      </div>
    </aside>
  );
}
