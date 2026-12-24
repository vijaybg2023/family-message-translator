import { NextResponse } from "next/server";
import { errorResponse, jsonError, senderSecret } from "@/lib/http";
import { processOutbound } from "@/lib/pipeline";
import { findById, secretsMatch } from "@/lib/store";
import { senderView } from "@/lib/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const message = await findById(id);
    const secret = senderSecret(request);
    if (!message || !secret || !secretsMatch(secret, message.senderSecretHash)) {
      return jsonError("Message not found", 404);
    }
    const processed = await processOutbound(id);
    return NextResponse.json(senderView(processed));
  } catch (error) {
    return errorResponse(error);
  }
}
