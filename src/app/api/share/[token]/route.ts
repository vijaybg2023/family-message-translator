import { NextResponse } from "next/server";
import { errorResponse, jsonError } from "@/lib/http";
import { findByShareToken } from "@/lib/store";
import { relativeView } from "@/lib/views";
import { optionalViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const viewer = await optionalViewer(request);
    const { token } = await context.params;
    const message = await findByShareToken(token, viewer.stage);
    if (!message || message.status !== "shared") {
      return jsonError("This link is not available.", 404);
    }
    return NextResponse.json(relativeView(message), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
