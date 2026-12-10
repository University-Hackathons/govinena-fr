import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { backendRequest } from "@/lib/auth/profile";
import { checkSchema, monitorDetailSchema, monitorSchema, monitorStatuses } from "@/features/monitoring/schema";
import { rateLimitedResponse } from "@/lib/http/rate-limit";

const headers = { "Cache-Control": "private, no-store" };
const messages: Record<number, string> = {
  400: "Invalid request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Monitoring record not found",
  409: "This monitor or recommendation changed, ended, or is no longer eligible. Reload and try again.",
  422: "Check the monitoring settings",
  503: "Monitoring service unavailable",
};
function error(status: number) {
  return NextResponse.json({ error: { message: messages[status] } }, { status, headers });
}

type Route = { kind: "list" | "create" | "detail" | "transition" | "check" | "decision" };
function classify(method: string, path: string[]): Route | null {
  const id = (value?: string) => z.uuid().safeParse(value).success;
  if (path.length === 0) return method === "GET" ? { kind: "list" } : method === "POST" ? { kind: "create" } : null;
  if (!id(path[0])) return null;
  if (path.length === 1 && method === "GET") return { kind: "detail" };
  if (method !== "POST") return null;
  if (path.length === 2 && ["pause", "resume", "stop"].includes(path[1])) return { kind: "transition" };
  if (path.length === 2 && path[1] === "check") return { kind: "check" };
  if (path.length === 4 && path[1] === "revisions" && id(path[2]) && path[3] === "decision") return { kind: "decision" };
  return null;
}

async function forward(request: NextRequest, params: Promise<{ path?: string[] }>) {
  const path = (await params).path ?? [];
  const route = classify(request.method, path);
  if (!route) return error(404);
  let body: string | undefined;
  if (request.method === "POST") {
    if (request.headers.get("origin") !== request.nextUrl.origin) return error(403);
    try {
      body = await request.text();
      if (new TextEncoder().encode(body).length > 16384) return error(400);
      body = body ? JSON.stringify(JSON.parse(body)) : "{}";
    } catch { return error(400); }
  }
  const query = new URLSearchParams();
  const status = request.nextUrl.searchParams.get("status");
  if (route.kind === "list" && status) {
    if (!(monitorStatuses as readonly string[]).includes(status)) return error(422);
    query.set("status", status);
  }
  const suffix = path.length ? `/${path.join("/")}` : "";
  try {
    const response = await backendRequest(`/monitoring${suffix}${query.size ? `?${query}` : ""}`, request.method, route.kind === "check" ? undefined : body);
    if (!response) return error(401);
    const limited = rateLimitedResponse(response); if (limited) return limited;
    if (!response.ok) return error([401, 403, 404, 409, 422].includes(response.status) ? response.status : 503);
    const data = await response.json();
    const parsed = route.kind === "list" ? z.array(monitorSchema).parse(data) : route.kind === "check" ? checkSchema.parse(data) : monitorDetailSchema.parse(data);
    return NextResponse.json(parsed, { status: response.status, headers });
  } catch { return error(503); }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) { return forward(request, params); }
export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) { return forward(request, params); }
