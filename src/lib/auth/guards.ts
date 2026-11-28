import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AdminPermission, SellerStatus, UserRole } from "@/types/database";

export interface UserContext {
  userId: string;
  email: string;
  fullName: string;
  phone: string | null;
  roles: UserRole[];
  adminPermissions: AdminPermission[];
  seller: {
    id: string;
    storeName: string;
    storeSlug: string;
    status: SellerStatus;
  } | null;
}

export async function getCurrentUserContext(): Promise<UserContext | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const [{ data: profile }, { data: roleRows }, { data: permRows }, { data: sellerRow }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, email, phone")
        .eq("id", user.id)
        .maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
      supabase
        .from("admin_permissions")
        .select("permission")
        .eq("user_id", user.id),
      supabase
        .from("seller_profiles")
        .select("id, store_name, store_slug, status")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

  const roles = (roleRows ?? []).map((r) => r.role as UserRole);
  const adminPermissions = (permRows ?? []).map(
    (p) => p.permission as AdminPermission
  );

  return {
    userId: user.id,
    email: profile?.email || user.email || "",
    fullName: profile?.full_name || "",
    phone: profile?.phone || null,
    roles: roles.length > 0 ? roles : ["customer"],
    adminPermissions,
    seller: sellerRow
      ? {
          id: sellerRow.id,
          storeName: sellerRow.store_name,
          storeSlug: sellerRow.store_slug,
          status: sellerRow.status as SellerStatus,
        }
      : null,
  };
}

export async function requireAuth(redirectTo = "/login"): Promise<UserContext> {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    redirect(redirectTo);
  }
  return ctx;
}

export async function requireSeller(): Promise<UserContext & { seller: NonNullable<UserContext["seller"]> }> {
  const ctx = await requireAuth("/seller/login");
  if (!ctx.seller) {
    redirect("/seller/register");
  }
  return ctx as UserContext & { seller: NonNullable<UserContext["seller"]> };
}

export async function requireAdmin(
  requiredPermission?: AdminPermission
): Promise<UserContext> {
  const ctx = await requireAuth("/login?next=/admin");
  if (!ctx.roles.includes("admin")) {
    redirect("/");
  }
  if (
    requiredPermission &&
    !ctx.adminPermissions.includes("super_admin") &&
    !ctx.adminPermissions.includes(requiredPermission)
  ) {
    redirect("/admin?error=insufficient_permissions");
  }
  return ctx;
}

export function hasAdminAccess(
  ctx: UserContext | null,
  permission?: AdminPermission
): boolean {
  if (!ctx || !ctx.roles.includes("admin")) return false;
  if (!permission) return true;
  return (
    ctx.adminPermissions.includes("super_admin") ||
    ctx.adminPermissions.includes(permission)
  );
}
