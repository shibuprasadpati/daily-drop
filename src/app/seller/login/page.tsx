import { AuthLoginCard } from "@/components/auth/AuthLoginCard";

export const metadata = { title: "Seller Portal Login" };

export default function SellerLoginPage() {
  return (
    <AuthLoginCard
      portalTitle="Daily Drop Seller Portal"
      portalSubtitle="Sign in to manage your products, orders, shipments, and payouts."
      defaultNext="/seller/dashboard"
      registerHref="/seller/register"
      registerLabel="Apply to sell on Daily Drop"
    />
  );
}
