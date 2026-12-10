import type { MetadataRoute } from "next";
import { siteUrl } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/login", "/register"],
      // Private workspace pages and the BFF API are not for crawlers.
      disallow: ["/api/", "/dashboard", "/produce", "/markets", "/recommendations", "/monitoring", "/notifications", "/history", "/settings", "/profile", "/onboarding", "/auth/", "/forgot-password", "/reset-password"],
    },
    sitemap: new URL("/sitemap.xml", base).toString(),
  };
}
