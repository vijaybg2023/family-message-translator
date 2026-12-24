import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { silentWav } from "../src/lib/demo-audio";
import { processOutbound, processReply } from "../src/lib/pipeline";
import { createSarvamClient } from "../src/lib/sarvam";
import { expiryFrom, hashSecret, mutateStore, newToken, saveAudioFile } from "../src/lib/store";

let tempDir = "";

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "fmt-test-"));
  process.env.DATA_DIR = tempDir;
  delete process.env.SARVAM_API_KEY;
});

afterEach(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

async function seedMessage() {
  const id = newToken();
  const file = `${id}-original.wav`;
  await saveAudioFile(file, silentWav(900));
  await mutateStore((store) => {
    store.messages.push({
      id,
      clientMessageId: "client-message-1",
      shareToken: newToken(),
      senderSecretHash: hashSecret("secret"),
      createdAt: new Date().toISOString(),
      expiresAt: expiryFrom(),
      language: "ml-IN",
      mode: "demo",
      status: "recorded",
      originalAudio: { file, mimeType: "audio/wav", durationMs: 900 },
      transcript: null,
      translation: null,
      spokenAudio: null,
      spokenSource: null,
      reply: null,
    });
  });
  return id;
}

describe("message pipeline", () => {
  it("uses labelled demo samples and does not call Sarvam when no key is set", async () => {
    const fetchImpl = vi.fn();
    const id = await seedMessage();
    const first = await processOutbound(id, {
      live: false,
      client: createSarvamClient({ apiKey: "unused", fetchImpl: fetchImpl as unknown as typeof fetch }),
    });
    const second = await processOutbound(id, {
      live: false,
      client: createSarvamClient({ apiKey: "unused", fetchImpl: fetchImpl as unknown as typeof fetch }),
    });

    expect(first.spokenSource).toBe("demo");
    expect(first.transcript).toContain("I reached home safely");
    expect(first.translation).toContain("വീട്ടിലെത്തി");
    expect(second.translation).toBe(first.translation);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("runs the live path once and reuses the stored result", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.endsWith("/speech-to-text")) {
        return new Response(
          JSON.stringify({
            request_id: "req-stt",
            transcript: "I reached home safely.",
            language_code: "en-IN",
          }),
          { status: 200 },
        );
      }
      if (target.endsWith("/translate")) {
        return new Response(
          JSON.stringify({
            request_id: "req-tr",
            translated_text: "ഞാൻ സുരക്ഷിതമായി വീട്ടിലെത്തി.",
            source_language_code: "en-IN",
          }),
          { status: 200 },
        );
      }
      if (target.endsWith("/text-to-speech")) {
        return new Response(
          JSON.stringify({
            request_id: "req-tts",
            audios: [Buffer.from("mp3-bytes").toString("base64")],
          }),
          { status: 200 },
        );
      }
      return new Response("unexpected", { status: 500 });
    });

    const id = await seedMessage();
    const client = createSarvamClient({ apiKey: "test-key-not-real", fetchImpl: fetchImpl as unknown as typeof fetch });
    const first = await processOutbound(id, { live: true, client });
    const callsAfterFirst = fetchImpl.mock.calls.length;
    const second = await processOutbound(id, { live: true, client });

    expect(first.mode).toBe("demo");
    expect(first.spokenSource).toBe("sarvam");
    expect(first.translation).toBe("ഞാൻ സുരക്ഷിതമായി വീട്ടിലെത്തി.");
    expect(second.spokenAudio?.file).toBe(first.spokenAudio?.file);
    expect(callsAfterFirst).toBe(3);
    expect(fetchImpl.mock.calls.length).toBe(3);
  });

  it("translates a reply to English and keeps the summary tied to the reply", async () => {
    const id = await seedMessage();
    await processOutbound(id, { live: false });
    await mutateStore((store) => {
      const message = store.messages.find((item) => item.id === id);
      if (message) message.status = "shared";
    });

    const replyFile = `${id}-reply.wav`;
    await saveAudioFile(replyFile, silentWav(800));
    const updated = await processReply(
      id,
      { file: replyFile, mimeType: "audio/wav", durationMs: 800 },
      { live: false },
    );

    expect(updated.reply?.source).toBe("demo");
    expect(updated.reply?.translationEn).toContain("Sunday");
    expect(updated.reply?.summaryNote).toContain("not Sarvam");
    expect(updated.reply?.questions.length).toBeGreaterThan(1);

    const again = await processReply(
      id,
      { file: replyFile, mimeType: "audio/wav", durationMs: 800 },
      { live: false },
    );
    expect(again.reply?.id).toBe(updated.reply?.id);
  });
});
