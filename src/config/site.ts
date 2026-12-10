export const siteConfig = {
  name: "AgriMarket",
  description:
    "GoviNena is an agentic AI-based farmer market decision support system being developed for Sri Lanka.",
  keywords: ["Sri Lanka", "farmers", "agriculture", "market prices", "decision support", "GoviNena"],
} as const;

/** Canonical public origin for metadata, robots and sitemap. Set NEXT_PUBLIC_SITE_URL in deployment. */
export function siteUrl(): URL {
  const value = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    if (value && /^https?:\/\//.test(value)) return new URL(value);
  } catch {}
  return new URL("http://localhost:3000");
}

export const publicRoutes = ["/", "/login", "/register"] as const;
