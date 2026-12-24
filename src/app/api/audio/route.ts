import { NextResponse } from "next/server";
import { errorResponse, jsonError, senderSecret } from "@/lib/http";
import { findById, findByShareToken, readAudioFile, secretsMatch } from "@/lib/store";
import { requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const viewer = await requireViewer(request);
    if (!viewer.ok) return viewer.response;

    const url = new URL(request.url);
    const messageId = url.searchParams.get("messageId");
    const shareToken = url.searchParams.get("token");
    const kind = url.searchParams.get("kind");
    if (!kind || (kind !== "original" && kind !== "spoken" && kind !== "reply")) {
      return jsonError("Unknown audio.", 400);
    }

    const message = messageId
      ? await findById(messageId, viewer.stage)
      : shareToken
        ? await findByShareToken(shareToken, viewer.stage)
        : undefined;
    if (!message) return jsonError("Audio not found.", 404);

    const secret = senderSecret(request);
    const senderOk = Boolean(secret && secretsMatch(secret, message.senderSecretHash));
    const shareOk = Boolean(shareToken && shareToken === message.shareToken && message.status === "shared");
    if (!senderOk && !shareOk) return jsonError("Audio not found.", 404);

    if (kind === "original" && !senderOk) return jsonError("Audio not found.", 404);
    if (kind === "reply" && !senderOk) return jsonError("Audio not found.", 404);
    if (kind === "spoken" && !senderOk && !shareOk) return jsonError("Audio not found.", 404);

    const ref =
      kind === "original"
        ? message.originalAudio
        : kind === "spoken"
          ? message.spokenAudio
          : message.reply?.originalAudio;
    if (!ref) return jsonError("Audio not found.", 404);

    const bytes = await readAudioFile(ref.file);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": ref.mimeType,
        "Cache-Control": "private, no-store",
        "Content-Length": String(bytes.length),
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
