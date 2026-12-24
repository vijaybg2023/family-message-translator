import { NextResponse } from "next/server";
import { errorResponse, jsonError } from "@/lib/http";
import { findByShareToken } from "@/lib/store";
import { relativeView } from "@/lib/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    const message = await findByShareToken(token);
    if (!message || (message.status !== "shared" && message.status !== "ready")) {
      return jsonError("This link is not available.", 404);
    }
    if (message.status !== "shared") {
      return jsonError("This link is not available.", 404);
    }
    return NextResponse.json(relativeView(message));
  } catch (error) {
    return errorResponse(error);
  }
}
