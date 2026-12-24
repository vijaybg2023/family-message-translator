import { NextResponse } from "next/server";
import { SarvamError } from "./sarvam";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "local";
  return "local";
}

export function senderSecret(request: Request): string | null {
  return request.headers.get("x-sender-secret");
}

export function errorResponse(error: unknown) {
  if (error instanceof SarvamError) {
    const status = error.status === 402 || error.status === 403 || error.status === 429 ? error.status : 502;
    return jsonError(error.message, status);
  }
  const message = error instanceof Error ? error.message : "Something went wrong.";
  const status = message.includes("not found") ? 404 : 400;
  return jsonError(message, status);
}
