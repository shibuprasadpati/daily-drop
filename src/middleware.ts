import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { publicEnv, isSupabaseConfigured } from "@/lib/env";

const PROTECTED_CUSTOMER_PREFIXES = ["/account", "/checkout"];
const PROTECTED_SELLER_PREFIXES = ["/seller"];
const SELLER_PUBLIC_ROUTES = new Set(["/seller/login", "/seller/register"]);
const PROTECTED_ADMIN_PREFIXES = ["/admin"];

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  if (!isSupabaseConfigured()) {
    return response;
  }

  const supabase = createServerClient(
    publicEnv.supabaseUrl,
    publicEnv.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  const isCustomerProtected = PROTECTED_CUSTOMER_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isSellerProtected =
    PROTECTED_SELLER_PREFIXES.some((prefix) => pathname.startsWith(prefix)) &&
    !SELLER_PUBLIC_ROUTES.has(pathname);
  const isAdminProtected = PROTECTED_ADMIN_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  if (!user && (isCustomerProtected || isSellerProtected || isAdminProtected)) {
    const loginPath = isSellerProtected ? "/seller/login" : "/login";
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = loginPath;
    redirectUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
