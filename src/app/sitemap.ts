import type { MetadataRoute } from "next";
import { publicRoutes, siteUrl } from "@/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return publicRoutes.map((path) => ({
    url: new URL(path, base).toString(),
    changeFrequency: path === "/" ? "monthly" : "yearly",
    priority: path === "/" ? 1 : 0.5,
  }));
}
