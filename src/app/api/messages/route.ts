import { NextResponse } from "next/server";
import { assertDuration, assertUploadSize, extensionForMime, normalizeMime } from "@/lib/audio";
import { isLiveMode } from "@/lib/config";
import { silentWav } from "@/lib/demo-audio";
import { clientIp, errorResponse, jsonError } from "@/lib/http";
import { DEFAULT_LANGUAGE, isLanguageCode } from "@/lib/languages";
import { allowCreate } from "@/lib/limits";
import {
  expiryFrom,
  findByClientMessageId,
  hashSecret,
  insertMessage,
  newToken,
  saveAudioFile,
  type MessageRecord,
} from "@/lib/store";
import { senderView } from "@/lib/views";
import { requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const viewer = await requireViewer(request);
    if (!viewer.ok) return viewer.response;

    const live = isLiveMode();
    if (!(await allowCreate(clientIp(request), live, viewer.stage))) {
      return jsonError("Too many messages for now. Please wait and try again.", 429);
    }

    const form = await request.formData();
    const languageValue = String(form.get("language") || DEFAULT_LANGUAGE);
    if (!isLanguageCode(languageValue)) return jsonError("Choose a supported language.", 400);

    const clientMessageId = String(form.get("clientMessageId") || "").trim();
    if (!/^[a-zA-Z0-9_-]{8,80}$/.test(clientMessageId)) {
      return jsonError("Missing message id.", 400);
    }

    const existing = await findByClientMessageId(clientMessageId, viewer.stage);
    if (existing) {
      return jsonError("This recording was already uploaded.", 409);
    }

    const demoSample = String(form.get("demoSample") || "") === "1";
    let bytes: Buffer;
    let mimeType: string;
    let claimedMs: number | undefined;

    if (demoSample) {
      if (live) return jsonError("Sample recordings are only available in demo mode.", 400);
      bytes = silentWav(1500);
      mimeType = "audio/wav";
      claimedMs = 1500;
    } else {
      const file = form.get("audio");
      if (!(file instanceof File)) return jsonError("Record a voice message first.", 400);
      bytes = Buffer.from(await file.arrayBuffer());
      mimeType = normalizeMime(file.type || "audio/webm");
      const claimed = Number(form.get("durationMs"));
      claimedMs = Number.isFinite(claimed) ? claimed : undefined;
    }

    assertUploadSize(bytes);
    const durationMs = await assertDuration(bytes, mimeType, claimedMs);

    const id = newToken();
    const senderSecret = newToken();
    const shareToken = newToken();
    const originalFile = `${id}-original.${extensionForMime(mimeType)}`;
    await saveAudioFile(originalFile, bytes, mimeType, viewer.stage);

    const now = new Date();
    const record: MessageRecord = {
      id,
      stage: viewer.stage,
      clientMessageId,
      shareToken,
      senderSecretHash: hashSecret(senderSecret),
      createdAt: now.toISOString(),
      expiresAt: expiryFrom(now),
      language: languageValue,
      mode: live ? "live" : "demo",
      status: "recorded",
      originalAudio: { file: originalFile, mimeType, durationMs },
      transcript: null,
      translation: null,
      spokenAudio: null,
      spokenSource: null,
      reply: null,
    };

    await insertMessage(record);

    return NextResponse.json(
      {
        ...senderView(record),
        senderSecret,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
