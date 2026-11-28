import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/products", "/categories", "/sellers", "/about", "/contact"],
        disallow: ["/admin", "/seller", "/account", "/api", "/checkout"],
      },
    ],
    sitemap: `${publicEnv.appUrl}/sitemap.xml`,
  };
}
