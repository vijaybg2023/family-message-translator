import { NextResponse } from "next/server";
import { errorResponse, jsonError, senderSecret } from "@/lib/http";
import { findById, mutateStore, secretsMatch } from "@/lib/store";
import { senderView } from "@/lib/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const message = await findById(id);
    const secret = senderSecret(request);
    if (!message || !secret || !secretsMatch(secret, message.senderSecretHash)) {
      return jsonError("Message not found", 404);
    }
    if (message.status !== "ready" && message.status !== "shared") {
      return jsonError("Check the translation before sharing.", 400);
    }
    const shared = await mutateStore((store) => {
      const current = store.messages.find((item) => item.id === id);
      if (!current) throw new Error("Message not found");
      current.status = "shared";
      return current;
    });
    return NextResponse.json(senderView(shared));
  } catch (error) {
    return errorResponse(error);
  }
}
