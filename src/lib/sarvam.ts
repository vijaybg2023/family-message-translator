import { SARVAM_BASE_URL, readSarvamApiKey } from "./config";

export type FetchLike = typeof fetch;

export class SarvamError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "SarvamError";
    this.status = status;
    this.code = code;
  }
}

export type SpeechToTextResult = {
  requestId: string | null;
  transcript: string;
  languageCode: string | null;
};

export type TranslateResult = {
  requestId: string | null;
  translatedText: string;
  sourceLanguageCode: string;
};

export type TextToSpeechResult = {
  requestId: string | null;
  audio: Buffer;
  mimeType: string;
};

export type ChatUsage = {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
};

export type ChatResult = {
  id: string | null;
  content: string;
  usage: ChatUsage;
};

type SarvamClientOptions = {
  apiKey?: string;
  fetchImpl?: FetchLike;
  baseUrl?: string;
};

function requireKey(explicit?: string): string {
  const key = explicit?.trim() || readSarvamApiKey();
  if (!key) {
    throw new SarvamError("Sarvam API key is not configured", 500, "missing_api_key");
  }
  return key;
}

function sanitize(text: string, key: string): string {
  if (!key) return text;
  return text.split(key).join("[redacted]");
}

async function readError(response: Response, key: string): Promise<SarvamError> {
  let code = "sarvam_error";
  let message = `Sarvam request failed with status ${response.status}`;
  try {
    const body = (await response.json()) as {
      error?: { message?: string; code?: string };
      detail?: string;
    };
    if (body?.error?.message) message = body.error.message;
    else if (typeof body?.detail === "string") message = body.detail;
    if (body?.error?.code) code = body.error.code;
  } catch {
    // Keep the status-based message when the body is not JSON.
  }
  return new SarvamError(sanitize(message, key), response.status, code);
}

function authHeaders(key: string): HeadersInit {
  return { "api-subscription-key": key };
}

export function createSarvamClient(options: SarvamClientOptions = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = options.baseUrl ?? SARVAM_BASE_URL;

  async function speechToText(input: {
    audio: Buffer;
    filename: string;
    mimeType: string;
    languageCode: string;
  }): Promise<SpeechToTextResult> {
    const key = requireKey(options.apiKey);
    const form = new FormData();
    const bytes = new Uint8Array(input.audio);
    form.append("file", new Blob([bytes], { type: input.mimeType }), input.filename);
    form.append("model", "saaras:v4");
    form.append("mode", "transcribe");
    form.append("language_code", input.languageCode);

    const response = await fetchImpl(`${baseUrl}/speech-to-text`, {
      method: "POST",
      headers: authHeaders(key),
      body: form,
    });
    if (!response.ok) throw await readError(response, key);

    const body = (await response.json()) as {
      request_id?: string | null;
      transcript?: string;
      language_code?: string | null;
    };
    if (!body.transcript || !body.transcript.trim()) {
      throw new SarvamError("Speech to text returned an empty transcript", 502, "empty_transcript");
    }
    return {
      requestId: body.request_id ?? null,
      transcript: body.transcript.trim(),
      languageCode: body.language_code ?? null,
    };
  }

  async function translate(input: {
    text: string;
    sourceLanguageCode: string;
    targetLanguageCode: string;
  }): Promise<TranslateResult> {
    const key = requireKey(options.apiKey);
    const response = await fetchImpl(`${baseUrl}/translate`, {
      method: "POST",
      headers: {
        ...authHeaders(key),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        input: input.text,
        source_language_code: input.sourceLanguageCode,
        target_language_code: input.targetLanguageCode,
        model: "mayura:v1",
        mode: "modern-colloquial",
      }),
    });
    if (!response.ok) throw await readError(response, key);

    const body = (await response.json()) as {
      request_id?: string | null;
      translated_text?: string;
      source_language_code?: string;
    };
    if (!body.translated_text || !body.translated_text.trim()) {
      throw new SarvamError("Translation returned empty text", 502, "empty_translation");
    }
    return {
      requestId: body.request_id ?? null,
      translatedText: body.translated_text.trim(),
      sourceLanguageCode: body.source_language_code ?? input.sourceLanguageCode,
    };
  }

  async function textToSpeech(input: {
    text: string;
    languageCode: string;
    speaker: string;
  }): Promise<TextToSpeechResult> {
    const key = requireKey(options.apiKey);
    const response = await fetchImpl(`${baseUrl}/text-to-speech`, {
      method: "POST",
      headers: {
        ...authHeaders(key),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: input.text,
        language_code: input.languageCode,
        model: "bulbul:v4-flash",
        speaker: input.speaker,
        output_audio_codec: "mp3",
        speech_sample_rate: 22050,
        pace: 0.95,
      }),
    });
    if (!response.ok) throw await readError(response, key);

    const body = (await response.json()) as {
      request_id?: string | null;
      audios?: unknown;
    };
    const encoded = Array.isArray(body.audios) ? body.audios[0] : undefined;
    if (typeof encoded !== "string" || !encoded) {
      throw new SarvamError("Text to speech returned no audio", 502, "empty_audio");
    }
    return {
      requestId: body.request_id ?? null,
      audio: Buffer.from(encoded, "base64"),
      mimeType: "audio/mpeg",
    };
  }

  async function summarizeReply(input: {
    englishTranslation: string;
    nativeTranscript: string;
  }): Promise<ChatResult> {
    const key = requireKey(options.apiKey);
    const response = await fetchImpl(`${baseUrl}/v2/chat/completions`, {
      method: "POST",
      headers: {
        ...authHeaders(key),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "sarvam-105b",
        temperature: 0.2,
        reasoning_effort: "none",
        max_tokens: 400,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You help someone abroad understand a short voice reply from family in India. Use only facts that are explicitly present in the transcript and the English translation. Do not invent names, relationships, health details, places, dates, or plans. If a detail is not stated, leave it out. If the reply does not mention health, do not mention health. Return JSON only with keys summary (one or two sentences) and questions (an array of 2 to 4 short questions the sender could ask on the next call). Questions must follow from what was said or from a clearly missing practical detail, and must not assume unstated family or health facts.",
          },
          {
            role: "user",
            content: JSON.stringify({
              native_transcript: input.nativeTranscript,
              english_translation: input.englishTranslation,
            }),
          },
        ],
      }),
    });
    if (!response.ok) throw await readError(response, key);

    const body = (await response.json()) as {
      id?: string;
      choices?: Array<{ message?: { content?: string | null } }>;
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
      };
    };
    const content = body.choices?.[0]?.message?.content?.trim() ?? "";
    if (!content) {
      throw new SarvamError("Summary model returned empty content", 502, "empty_summary");
    }
    return {
      id: body.id ?? null,
      content,
      usage: {
        promptTokens: body.usage?.prompt_tokens ?? null,
        completionTokens: body.usage?.completion_tokens ?? null,
        totalTokens: body.usage?.total_tokens ?? null,
      },
    };
  }

  return { speechToText, translate, textToSpeech, summarizeReply };
}

export type SarvamClient = ReturnType<typeof createSarvamClient>;

export function splitForTranslation(text: string, maxChars: number): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return [trimmed];
  const parts: string[] = [];
  let remaining = trimmed;
  while (remaining.length > maxChars) {
    const window = remaining.slice(0, maxChars);
    const breakAt = Math.max(window.lastIndexOf(". "), window.lastIndexOf("? "), window.lastIndexOf("! "), window.lastIndexOf(" "));
    const cut = breakAt > maxChars * 0.4 ? breakAt + 1 : maxChars;
    parts.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) parts.push(remaining);
  return parts;
}

export function parseSummaryPayload(content: string): { summary: string; questions: string[] } {
  const stripped = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  const parsed = JSON.parse(stripped) as { summary?: unknown; questions?: unknown };
  if (typeof parsed.summary !== "string" || !parsed.summary.trim()) {
    throw new Error("Summary JSON is missing summary");
  }
  if (!Array.isArray(parsed.questions)) {
    throw new Error("Summary JSON is missing questions");
  }
  const questions = parsed.questions
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 4);
  if (questions.length < 2) {
    throw new Error("Summary JSON needs at least two questions");
  }
  return { summary: parsed.summary.trim(), questions };
}
