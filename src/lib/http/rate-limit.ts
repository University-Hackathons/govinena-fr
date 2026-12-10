import "server-only";
import { NextResponse } from "next/server";

/**
 * Pass a backend 429 through to the browser with its Retry-After (bounded), instead of
 * collapsing it into "service unavailable". Returns null for any other status.
 */
export function rateLimitedResponse(response: Response): NextResponse | null {
  if (response.status !== 429) return null;
  const seconds = Math.min(Math.max(Number.parseInt(response.headers.get("retry-after") ?? "", 10) || 30, 1), 3600);
  return NextResponse.json(
    { error: { code: "rate_limited", message: `Too many requests. Please wait ${seconds} seconds and try again.`, details: [] } },
    { status: 429, headers: { "Cache-Control": "private, no-store", "Retry-After": String(seconds) } },
  );
}
