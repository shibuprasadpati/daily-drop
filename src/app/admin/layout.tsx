import React from "react";
import { requireAdmin } from "@/lib/auth/guards";
import { AdminSidebar } from "@/components/admin/AdminSidebar";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireAdmin();

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      <AdminSidebar permissions={ctx.adminPermissions} email={ctx.email} />
      <div className="flex-1 p-5 sm:p-8">{children}</div>
    </div>
  );
}
