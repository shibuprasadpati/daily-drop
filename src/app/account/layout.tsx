import React from "react";
import { StoreShell } from "@/components/layout/StoreShell";
import { AccountSidebar } from "@/components/account/AccountSidebar";
import { requireAuth } from "@/lib/auth/guards";

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireAuth("/login?next=/account");

  return (
    <StoreShell>
      <div className="dd-container py-8 sm:py-10">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <AccountSidebar fullName={ctx.fullName} email={ctx.email} />
          </div>
          <div className="lg:col-span-9">{children}</div>
        </div>
      </div>
    </StoreShell>
  );
}
