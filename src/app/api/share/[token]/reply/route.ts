import { NextResponse } from "next/server";
import { assertDuration, assertUploadSize, extensionForMime, normalizeMime } from "@/lib/audio";
import { isLiveMode } from "@/lib/config";
import { silentWav } from "@/lib/demo-audio";
import { clientIp, errorResponse, jsonError } from "@/lib/http";
import { allowCreate } from "@/lib/limits";
import { processReply } from "@/lib/pipeline";
import { findByShareToken, newToken, saveAudioFile } from "@/lib/store";
import { relativeView } from "@/lib/views";
import { requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const viewer = await requireViewer(request);
    if (!viewer.ok) return viewer.response;
    const { token } = await context.params;
    const message = await findByShareToken(token, viewer.stage);
    if (!message || message.status !== "shared") {
      return jsonError("This link is not available.", 404);
    }
    if (message.reply) {
      return NextResponse.json(relativeView(message), {
        headers: { "Cache-Control": "private, no-store" },
      });
    }

    const live = isLiveMode();
    if (!(await allowCreate(clientIp(request), live, viewer.stage))) {
      return jsonError("Too many messages for now. Please wait and try again.", 429);
    }

    const form = await request.formData();
    const demoSample = String(form.get("demoSample") || "") === "1";
    let bytes: Buffer;
    let mimeType: string;
    let claimedMs: number | undefined;

    if (demoSample) {
      if (live || message.mode !== "demo") {
        return jsonError("Sample replies are only available in demo mode.", 400);
      }
      bytes = silentWav(1500);
      mimeType = "audio/wav";
      claimedMs = 1500;
    } else {
      const file = form.get("audio");
      if (!(file instanceof File)) return jsonError("Record a reply first.", 400);
      bytes = Buffer.from(await file.arrayBuffer());
      mimeType = normalizeMime(file.type || "audio/webm");
      const claimed = Number(form.get("durationMs"));
      claimedMs = Number.isFinite(claimed) ? claimed : undefined;
    }

    assertUploadSize(bytes);
    const durationMs = await assertDuration(bytes, mimeType, claimedMs);
    const replyFile = `${message.id}-reply-${newToken().slice(0, 8)}.${extensionForMime(mimeType)}`;
    await saveAudioFile(replyFile, bytes, mimeType, viewer.stage);

    const updated = await processReply(message.id, {
      file: replyFile,
      mimeType,
      durationMs,
    });
    return NextResponse.json(relativeView(updated), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
