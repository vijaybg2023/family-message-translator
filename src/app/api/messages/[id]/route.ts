import { NextResponse } from "next/server";
import { errorResponse, jsonError, senderSecret } from "@/lib/http";
import { deleteMessage, findById, secretsMatch } from "@/lib/store";
import { senderView } from "@/lib/views";
import { requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function loadOwned(id: string, request: Request) {
  const viewer = await requireViewer(request);
  if (!viewer.ok) return { error: viewer.response };
  const message = await findById(id, viewer.stage);
  if (!message) return { error: jsonError("Message not found", 404) };
  const secret = senderSecret(request);
  if (!secret || !secretsMatch(secret, message.senderSecretHash)) {
    return { error: jsonError("Message not found", 404) };
  }
  return { message };
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const loaded = await loadOwned(id, request);
    if ("error" in loaded && loaded.error) return loaded.error;
    return NextResponse.json(senderView(loaded.message!), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const loaded = await loadOwned(id, request);
    if ("error" in loaded && loaded.error) return loaded.error;
    await deleteMessage(id);
    return NextResponse.json({ deleted: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
