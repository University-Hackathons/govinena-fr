// Pure deployment-environment check (no imports, so node:test can load it directly).
// Reports variable NAMES only; values are never echoed.

export type EnvReport = { errors: string[]; warnings: string[] };

function url(value: string | undefined) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return /^https?:$/.test(parsed.protocol) ? parsed : null;
  } catch {
    return null;
  }
}

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/;

export function checkDeploymentEnv(env: Record<string, string | undefined>, production: boolean): EnvReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const supabase = url(env.SUPABASE_URL);
  if (!supabase) errors.push("SUPABASE_URL must be an http(s) URL");
  if (!env.SUPABASE_PUBLISHABLE_KEY?.trim()) errors.push("SUPABASE_PUBLISHABLE_KEY is required");
  if (/^sb_secret_|service_role/i.test(env.SUPABASE_PUBLISHABLE_KEY ?? ""))
    errors.push("SUPABASE_PUBLISHABLE_KEY must be the publishable key, never a secret/service-role key");
  const api = url(env.API_BASE_URL || env.NEXT_PUBLIC_API_BASE_URL);
  if (!api) errors.push("API_BASE_URL (or NEXT_PUBLIC_API_BASE_URL) must be an http(s) URL");
  if (env.MAPBOX_ACCESS_TOKEN && !env.MAPBOX_ACCESS_TOKEN.startsWith("pk."))
    errors.push("MAPBOX_ACCESS_TOKEN must be a public (pk.) token");
  const site = url(env.NEXT_PUBLIC_SITE_URL);
  if (production) {
    if (supabase && supabase.protocol !== "https:") errors.push("SUPABASE_URL must use https in production");
    if (!site) warnings.push("NEXT_PUBLIC_SITE_URL is not set; metadata and sitemap use http://localhost:3000");
    else if (site.protocol !== "https:" || LOCAL.test(site.hostname))
      warnings.push("NEXT_PUBLIC_SITE_URL should be the public https origin");
    if (api && api.protocol !== "https:" && !LOCAL.test(api.hostname) && !api.hostname.endsWith(".internal"))
      warnings.push("API_BASE_URL uses http over a non-private host; prefer https");
  }
  return { errors, warnings };
}
