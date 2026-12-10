import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { backendRequest } from "@/lib/auth/profile";
import { locales } from "@/i18n/config";
import { rateLimitedResponse } from "@/lib/http/rate-limit";

const headers = { "Cache-Control": "no-store" };
const bodySchema = z.object({ preferred_language: z.enum(locales) }).strict();
const messages: Record<number, string> = { 400: "Invalid JSON request", 401: "Unauthorized", 403: "Forbidden", 404: "Farmer profile not found", 422: "Unsupported language", 503: "Service Unavailable" };
function error(status: number) { return NextResponse.json({ error: { message: messages[status] } }, { status, headers }); }

export async function PUT(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return error(403);
  let body: string;
  try {
    const text = await request.text();
    if (text.length > 1024) return error(400);
    const parsed = bodySchema.safeParse(JSON.parse(text));
    if (!parsed.success) return error(422);
    body = JSON.stringify(parsed.data);
  } catch { return error(400); }
  try {
    const response = await backendRequest("/farmer/profile/language", "PUT", body);
    if (!response) return error(401);
    const limited = rateLimitedResponse(response); if (limited) return limited;
    if (!response.ok) return error([401, 403, 404, 422].includes(response.status) ? response.status : 503);
    const data = await response.json();
    return NextResponse.json({ preferred_language: z.enum(locales).parse(data.preferred_language) }, { headers });
  } catch { return error(503); }
}
