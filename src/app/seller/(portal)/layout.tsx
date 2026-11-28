import React from "react";
import { requireSeller } from "@/lib/auth/guards";
import { SellerSidebar } from "@/components/seller/SellerSidebar";

export default async function SellerPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireSeller();

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      <SellerSidebar
        storeName={ctx.seller.storeName}
        storeSlug={ctx.seller.storeSlug}
        status={ctx.seller.status}
        isAdmin={ctx.roles.includes("admin")}
      />
      <div className="flex-1 p-5 sm:p-8">
        {ctx.seller.status !== "approved" && (
          <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>Account Status: {ctx.seller.status.replaceAll("_", " ")}</strong> —{" "}
            {ctx.seller.status === "pending_approval"
              ? "Your KYC documents are under review by Daily Drop administrators. Products cannot be published until approved."
              : "Your seller storefront is currently restricted. Contact Daily Drop support for details."}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
