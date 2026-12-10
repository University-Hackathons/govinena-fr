import { NextResponse } from "next/server";
import { backendRequest } from "@/lib/auth/profile";
import { dashboardSchema } from "@/features/dashboard/schema";

const headers = { "Cache-Control": "private, no-store" };
const messages: Record<number, string> = { 401: "Unauthorized", 403: "Forbidden", 503: "Dashboard unavailable" };
function error(status: number) { return NextResponse.json({ error: { message: messages[status] } }, { status, headers }); }

export async function GET() {
  try {
    const response = await backendRequest("/dashboard/summary", "GET");
    if (!response) return error(401);
    if (!response.ok) return error([401, 403].includes(response.status) ? response.status : 503);
    return NextResponse.json(dashboardSchema.parse(await response.json()), { headers });
  } catch { return error(503); }
}
