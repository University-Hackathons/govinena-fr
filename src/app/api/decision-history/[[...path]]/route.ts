import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { backendRequest } from "@/lib/auth/profile";
import { detailSchema, filterSchema, historyPageSchema, modifiedSchema, outcomePayloadSchema } from "@/features/decision-history/schema";
import { rateLimitedResponse } from "@/lib/http/rate-limit";

const headers = { "Cache-Control": "private, no-store" };
const messages: Record<number, string> = { 400: "Invalid request", 401: "Unauthorized", 403: "Forbidden", 404: "History record not found", 409: "This record changed or this batch's sale is already reported. Reload and try again.", 422: "Check the entered values", 503: "Decision history unavailable" };
function error(status: number) { return NextResponse.json({ error: { message: messages[status] } }, { status, headers }); }

type Kind = "list" | "detail" | "outcome" | "decision";
function classify(method: string, path: string[]): Kind | null {
  if (path.length === 0) return method === "GET" ? "list" : null;
  if (!z.uuid().safeParse(path[0]).success) return null;
  if (path.length === 1) return method === "GET" ? "detail" : null;
  if (path.length === 2 && path[1] === "outcome") return method === "PUT" ? "outcome" : null;
  if (path.length === 2 && path[1] === "decision") return method === "POST" ? "decision" : null;
  return null;
}

async function forward(request: NextRequest, params: Promise<{ path?: string[] }>) {
  const path = (await params).path ?? [];
  const kind = classify(request.method, path);
  if (!kind) return error(404);
  let body: string | undefined;
  if (kind === "outcome" || kind === "decision") {
    if (request.headers.get("origin") !== request.nextUrl.origin) return error(403);
    try {
      const text = await request.text();
      if (new TextEncoder().encode(text).length > 8192) return error(400);
      const parsed = (kind === "outcome" ? outcomePayloadSchema : modifiedSchema).safeParse(JSON.parse(text));
      if (!parsed.success) return error(422);
      body = JSON.stringify(parsed.data);
    } catch { return error(400); }
  }
  let query = "";
  if (kind === "list") {
    const parsed = filterSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) return error(422);
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(parsed.data)) if (value !== undefined) search.set(key, String(value));
    query = search.size ? `?${search}` : "";
  }
  try {
    const response = await backendRequest(`/decision-history${path.length ? `/${path.join("/")}` : ""}${query}`, request.method, body);
    if (!response) return error(401);
    const limited = rateLimitedResponse(response); if (limited) return limited;
    if (!response.ok) return error([401, 403, 404, 409, 422].includes(response.status) ? response.status : 503);
    const data = await response.json();
    return NextResponse.json(kind === "list" ? historyPageSchema.parse(data) : detailSchema.parse(data), { status: response.status, headers });
  } catch { return error(503); }
}

type Context = { params: Promise<{ path?: string[] }> };
export async function GET(request: NextRequest, { params }: Context) { return forward(request, params); }
export async function POST(request: NextRequest, { params }: Context) { return forward(request, params); }
export async function PUT(request: NextRequest, { params }: Context) { return forward(request, params); }
