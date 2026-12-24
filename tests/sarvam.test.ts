import { describe, expect, it, vi } from "vitest";
import { createSarvamClient, parseSummaryPayload, splitForTranslation } from "../src/lib/sarvam";

const KEY = "test-key-not-real";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Sarvam client", () => {
  it("transcribes with Saaras v4 and the documented multipart fields", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe("https://api.sarvam.ai/speech-to-text");
      expect(init?.method).toBe("POST");
      const headers = new Headers(init?.headers);
      expect(headers.get("api-subscription-key")).toBe(KEY);
      const form = init?.body as FormData;
      expect(form.get("model")).toBe("saaras:v4");
      expect(form.get("mode")).toBe("transcribe");
      expect(form.get("language_code")).toBe("en-IN");
      expect(form.get("file")).toBeInstanceOf(Blob);
      return jsonResponse({
        request_id: "20250101_0a1b2c3d-1234-5678-9abc-def012345678",
        transcript: "I reached home safely.",
        language_code: "en-IN",
      });
    });

    const client = createSarvamClient({ apiKey: KEY, fetchImpl: fetchImpl as unknown as typeof fetch });
    const result = await client.speechToText({
      audio: Buffer.from("fake-audio"),
      filename: "clip.webm",
      mimeType: "audio/webm",
      languageCode: "en-IN",
    });

    expect(result.transcript).toBe("I reached home safely.");
    expect(result.languageCode).toBe("en-IN");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("translates with Mayura in modern colloquial mode", async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body).toMatchObject({
        input: "I reached home safely.",
        source_language_code: "en-IN",
        target_language_code: "ml-IN",
        model: "mayura:v1",
        mode: "modern-colloquial",
      });
      return jsonResponse({
        request_id: "20250101_0a1b2c3d-1234-5678-9abc-def012345678",
        translated_text: "ഞാൻ സുരക്ഷിതമായി വീട്ടിലെത്തി.",
        source_language_code: "en-IN",
      });
    });

    const client = createSarvamClient({ apiKey: KEY, fetchImpl: fetchImpl as unknown as typeof fetch });
    const result = await client.translate({
      text: "I reached home safely.",
      sourceLanguageCode: "en-IN",
      targetLanguageCode: "ml-IN",
    });
    expect(result.translatedText).toContain("വീട്ടിലെത്തി");
  });

  it("decodes Bulbul base64 audio from the documented response shape", async () => {
    const wav = Buffer.from("RIFF-demo-bytes");
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.model).toBe("bulbul:v4-flash");
      expect(body.speaker).toBe("nimisha_ml_companion");
      expect(body.language_code).toBe("ml-IN");
      expect(body.output_audio_codec).toBe("mp3");
      return jsonResponse({
        request_id: "20250101_0a1b2c3d-1234-5678-9abc-def012345678",
        audios: [wav.toString("base64")],
      });
    });

    const client = createSarvamClient({ apiKey: KEY, fetchImpl: fetchImpl as unknown as typeof fetch });
    const result = await client.textToSpeech({
      text: "ഞാൻ സുരക്ഷിതമായി വീട്ടിലെത്തി.",
      languageCode: "ml-IN",
      speaker: "nimisha_ml_companion",
    });
    expect(result.audio.equals(wav)).toBe(true);
    expect(result.mimeType).toBe("audio/mpeg");
  });

  it("asks Sarvam 105B for a grounded JSON summary", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe("https://api.sarvam.ai/v2/chat/completions");
      const body = JSON.parse(String(init?.body));
      expect(body.model).toBe("sarvam-105b");
      expect(body.reasoning_effort).toBe("none");
      expect(body.response_format).toEqual({ type: "json_object" });
      expect(body.messages[0].content).toContain("Do not invent");
      return jsonResponse({
        id: "20250101_0a1b2c3d-1234-5678-9abc-def012345678",
        choices: [
          {
            finish_reason: "stop",
            index: 0,
            message: {
              role: "assistant",
              content: JSON.stringify({
                summary: "They said they are well and asked for a Sunday call.",
                questions: ["What time on Sunday works?", "Did they eat on time?"],
              }),
              refusal: null,
              reasoning_content: null,
            },
          },
        ],
        model: "sarvam-105b",
        object: "chat.completion",
        usage: { prompt_tokens: 80, completion_tokens: 40, total_tokens: 120 },
      });
    });

    const client = createSarvamClient({ apiKey: KEY, fetchImpl: fetchImpl as unknown as typeof fetch });
    const result = await client.summarizeReply({
      englishTranslation: "Good. We are doing well. Call on Sunday.",
      nativeTranscript: "നന്നായി. ഞങ്ങൾ സുഖമായിരിക്കുന്നു. ഞായറാഴ്ച വിളിക്കൂ.",
    });
    const parsed = parseSummaryPayload(result.content);
    expect(parsed.questions).toHaveLength(2);
    expect(result.usage.totalTokens).toBe(120);
  });

  it("maps a documented quota error without echoing the key", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ error: { message: "No credits available.", code: "insufficient_quota_error" } }, 402),
    );
    const client = createSarvamClient({ apiKey: KEY, fetchImpl: fetchImpl as unknown as typeof fetch });
    await expect(
      client.translate({ text: "Hello", sourceLanguageCode: "en-IN", targetLanguageCode: "hi-IN" }),
    ).rejects.toMatchObject({ status: 402, code: "insufficient_quota_error" });
  });

  it("splits text that exceeds the Mayura character limit", () => {
    const text = `${"Hello family. ".repeat(90)}Done.`;
    const parts = splitForTranslation(text, 1000);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((part) => part.length <= 1000)).toBe(true);
  });
});
