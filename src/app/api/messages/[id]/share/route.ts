import { NextResponse } from "next/server";
import { errorResponse, jsonError, senderSecret } from "@/lib/http";
import { findById, secretsMatch, updateMessage } from "@/lib/store";
import { senderView } from "@/lib/views";
import { requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await requireViewer(request);
    if (!viewer.ok) return viewer.response;
    const { id } = await context.params;
    const message = await findById(id, viewer.stage);
    const secret = senderSecret(request);
    if (!message || !secret || !secretsMatch(secret, message.senderSecretHash)) {
      return jsonError("Message not found", 404);
    }
    if (message.status !== "ready" && message.status !== "shared") {
      return jsonError("Check the translation before sharing.", 400);
    }
    const shared = await updateMessage(id, { status: "shared" });
    return NextResponse.json(senderView(shared), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
