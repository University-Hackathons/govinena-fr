import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { backendRequest } from "@/lib/auth/profile";
import { categories, markAllSchema, notificationSchema, pageSchema, preferencesSchema, preferencesUpdateSchema, unreadSchema } from "@/features/notifications/schema";
import { rateLimitedResponse } from "@/lib/http/rate-limit";

const headers = { "Cache-Control": "private, no-store" };
const messages: Record<number, string> = { 400: "Invalid request", 401: "Unauthorized", 403: "Forbidden", 404: "Notification not found", 422: "Check the notification settings", 503: "Notifications unavailable" };
function error(status: number) { return NextResponse.json({ error: { message: messages[status] } }, { status, headers }); }

type Kind = "list" | "count" | "readAll" | "read" | "getPrefs" | "putPrefs";
function classify(method: string, path: string[]): Kind | null {
  if (path.length === 0) return method === "GET" ? "list" : null;
  if (path.length === 1 && path[0] === "unread-count") return method === "GET" ? "count" : null;
  if (path.length === 1 && path[0] === "read-all") return method === "POST" ? "readAll" : null;
  if (path.length === 1 && path[0] === "preferences") return method === "GET" ? "getPrefs" : method === "PUT" ? "putPrefs" : null;
  if (path.length === 2 && path[1] === "read" && z.uuid().safeParse(path[0]).success) return method === "POST" ? "read" : null;
  return null;
}

const listQuery = z.object({
  unread_only: z.enum(["true", "false"]).optional(),
  category: z.enum(categories).optional(),
  page: z.coerce.number().int().min(1).max(100000).optional(),
  page_size: z.coerce.number().int().min(1).max(50).optional(),
}).strict();

async function forward(request: NextRequest, params: Promise<{ path?: string[] }>) {
  const path = (await params).path ?? [];
  const kind = classify(request.method, path);
  if (!kind) return error(404);
  let body: string | undefined;
  if (request.method !== "GET") {
    if (request.headers.get("origin") !== request.nextUrl.origin) return error(403);
    if (kind === "putPrefs") {
      try {
        const text = await request.text();
        if (new TextEncoder().encode(text).length > 4096) return error(400);
        const parsed = preferencesUpdateSchema.safeParse(JSON.parse(text));
        if (!parsed.success) return error(422);
        body = JSON.stringify(parsed.data);
      } catch { return error(400); }
    }
  }
  let query = "";
  if (kind === "list") {
    const parsed = listQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) return error(422);
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(parsed.data)) if (value !== undefined) search.set(key, String(value));
    query = search.size ? `?${search}` : "";
  }
  try {
    const response = await backendRequest(`/notifications${path.length ? `/${path.join("/")}` : ""}${query}`, request.method, body);
    if (!response) return error(401);
    const limited = rateLimitedResponse(response); if (limited) return limited;
    if (!response.ok) return error([401, 403, 404, 422].includes(response.status) ? response.status : 503);
    const data = await response.json();
    const schema = { list: pageSchema, count: unreadSchema, readAll: markAllSchema, read: notificationSchema, getPrefs: preferencesSchema, putPrefs: preferencesSchema }[kind];
    return NextResponse.json(schema.parse(data), { status: response.status, headers });
  } catch { return error(503); }
}

type Context = { params: Promise<{ path?: string[] }> };
export async function GET(request: NextRequest, { params }: Context) { return forward(request, params); }
export async function POST(request: NextRequest, { params }: Context) { return forward(request, params); }
export async function PUT(request: NextRequest, { params }: Context) { return forward(request, params); }
