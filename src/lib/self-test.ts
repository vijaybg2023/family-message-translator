import { isLiveMode } from "./config";
import { sql } from "./db";
import { getLanguage } from "./languages";
import { createSarvamClient, parseSummaryPayload, SarvamError, type SarvamClient } from "./sarvam";
import { newToken } from "./store";
import type { AppStage } from "./stage";

export type SelfTestStep = {
  product: "Saaras" | "Mayura" | "Bulbul" | "Sarvam 105B";
  name: string;
  status: "pass" | "fail" | "skipped";
  error: string | null;
};

export type SelfTestResult = {
  mode: "demo" | "live";
  ranAt: string;
  reused: boolean;
  notice: string;
  steps: SelfTestStep[];
};

const LIVE_WINDOW_MS = 24 * 60 * 60 * 1000;
const RETRY_AFTER_MS = 60 * 60 * 1000;
const MAX_LIVE_ATTEMPTS = 2;
const ENGLISH_LINE = "I am home.";
const MALAYALAM_REPLY = "ഞങ്ങൾ സുഖമായിരിക്കുന്നു.";

const selfTestLocks = new Map<string, Promise<SelfTestResult>>();

function failMessage(error: unknown): string {
  if (error instanceof SarvamError) return error.message;
  if (error instanceof Error) return error.message;
  return "The request failed.";
}

function liveFailed(result: SelfTestResult): boolean {
  return result.steps.some((step) => step.status !== "pass");
}

type StoredTest = { startedAt: string; result: SelfTestResult };

async function liveTestsSince(stage: AppStage, sinceIso: string): Promise<StoredTest[]> {
  const rows = await sql<{ started_at: Date | string; result: SelfTestResult | string }>(
    "select started_at, result from self_tests where stage = $1 and mode = 'live' and started_at >= $2 order by started_at desc",
    [stage, sinceIso],
  );
  return rows.map((row) => ({
    startedAt: row.started_at instanceof Date ? row.started_at.toISOString() : new Date(row.started_at).toISOString(),
    result: typeof row.result === "string" ? (JSON.parse(row.result) as SelfTestResult) : row.result,
  }));
}

export async function readSelfTest(stage: AppStage): Promise<SelfTestResult | null> {
  const rows = await liveTestsSince(stage, new Date(0).toISOString());
  return rows[0]?.result ?? null;
}

function reusedResult(result: SelfTestResult, notice: string): SelfTestResult {
  return { ...result, reused: true, notice };
}

export async function runSelfTest(stage: AppStage, client?: SarvamClient, now = Date.now()): Promise<SelfTestResult> {
  const pending = selfTestLocks.get(stage);
  if (pending) return pending;
  const work = runSelfTestOnce(stage, client, now).finally(() => selfTestLocks.delete(stage));
  selfTestLocks.set(stage, work);
  return work;
}

async function runSelfTestOnce(stage: AppStage, client: SarvamClient | undefined, now: number): Promise<SelfTestResult> {
  if (!isLiveMode() && !client) {
    return {
      mode: "demo",
      ranAt: new Date(now).toISOString(),
      reused: false,
      notice: "Demo mode. No Sarvam calls were made. Add the API key to run the live self-test.",
      steps: [
        { product: "Bulbul", name: "Make short test clips", status: "skipped", error: null },
        { product: "Saaras", name: "Transcribe English and Malayalam", status: "skipped", error: null },
        { product: "Mayura", name: "Translate both directions", status: "skipped", error: null },
        { product: "Sarvam 105B", name: "Summarise the reply", status: "skipped", error: null },
      ],
    };
  }

  const recent = await liveTestsSince(stage, new Date(now - LIVE_WINDOW_MS).toISOString());
  const latest = recent[0];
  if (latest) {
    const age = now - new Date(latest.startedAt).getTime();
    const canRetry = liveFailed(latest.result) && recent.length < MAX_LIVE_ATTEMPTS && age >= RETRY_AFTER_MS;
    if (!canRetry) {
      const notice = liveFailed(latest.result)
        ? recent.length >= MAX_LIVE_ATTEMPTS
          ? "Two live self-tests already ran in the last 24 hours. This is the saved result, and no new Sarvam calls were made."
          : "The last live self-test failed. One retry is allowed after 1 hour. This is the saved result, and no new Sarvam calls were made."
        : "A live self-test already passed in the last 24 hours. This is the saved result, and no new Sarvam calls were made.";
      return reusedResult(latest.result, notice);
    }
  }

  const sarvam = client ?? createSarvamClient();
  const steps: SelfTestStep[] = [];
  const malayalam = getLanguage("ml-IN");

  let englishAudio: Buffer | null = null;
  let replyAudio: Buffer | null = null;
  let englishTranscript = "";
  let malayalamText = "";
  let replyTranscript = "";
  let replyEnglish = "";

  try {
    const clip = await sarvam.textToSpeech({
      text: ENGLISH_LINE,
      languageCode: "en-IN",
      speaker: "sanchita_en_companion",
    });
    englishAudio = clip.audio;
    steps.push({ product: "Bulbul", name: "English test clip", status: "pass", error: null });
  } catch (error) {
    steps.push({ product: "Bulbul", name: "English test clip", status: "fail", error: failMessage(error) });
  }

  if (englishAudio) {
    try {
      const stt = await sarvam.speechToText({
        audio: englishAudio,
        filename: "english.mp3",
        mimeType: "audio/mpeg",
        languageCode: "en-IN",
      });
      englishTranscript = stt.transcript;
      steps.push({ product: "Saaras", name: "English speech to text", status: "pass", error: null });
    } catch (error) {
      steps.push({ product: "Saaras", name: "English speech to text", status: "fail", error: failMessage(error) });
    }
  } else {
    steps.push({
      product: "Saaras",
      name: "English speech to text",
      status: "skipped",
      error: "No English clip was available.",
    });
  }

  if (englishTranscript) {
    try {
      const translated = await sarvam.translate({
        text: englishTranscript,
        sourceLanguageCode: "en-IN",
        targetLanguageCode: "ml-IN",
      });
      malayalamText = translated.translatedText;
      steps.push({ product: "Mayura", name: "English to Malayalam", status: "pass", error: null });
    } catch (error) {
      steps.push({ product: "Mayura", name: "English to Malayalam", status: "fail", error: failMessage(error) });
    }
  } else {
    steps.push({
      product: "Mayura",
      name: "English to Malayalam",
      status: "skipped",
      error: "No English transcript was available.",
    });
  }

  if (malayalamText) {
    try {
      await sarvam.textToSpeech({
        text: malayalamText,
        languageCode: "ml-IN",
        speaker: malayalam.speaker,
      });
      steps.push({ product: "Bulbul", name: "Malayalam speech", status: "pass", error: null });
    } catch (error) {
      steps.push({ product: "Bulbul", name: "Malayalam speech", status: "fail", error: failMessage(error) });
    }
  } else {
    steps.push({
      product: "Bulbul",
      name: "Malayalam speech",
      status: "skipped",
      error: "No Malayalam translation was available.",
    });
  }

  try {
    const replyClip = await sarvam.textToSpeech({
      text: MALAYALAM_REPLY,
      languageCode: "ml-IN",
      speaker: malayalam.speaker,
    });
    replyAudio = replyClip.audio;
    steps.push({ product: "Bulbul", name: "Malayalam reply clip", status: "pass", error: null });
  } catch (error) {
    steps.push({ product: "Bulbul", name: "Malayalam reply clip", status: "fail", error: failMessage(error) });
  }

  if (replyAudio) {
    try {
      const stt = await sarvam.speechToText({
        audio: replyAudio,
        filename: "reply.mp3",
        mimeType: "audio/mpeg",
        languageCode: "ml-IN",
      });
      replyTranscript = stt.transcript;
      steps.push({ product: "Saaras", name: "Malayalam speech to text", status: "pass", error: null });
    } catch (error) {
      steps.push({ product: "Saaras", name: "Malayalam speech to text", status: "fail", error: failMessage(error) });
    }
  } else {
    steps.push({
      product: "Saaras",
      name: "Malayalam speech to text",
      status: "skipped",
      error: "No Malayalam reply clip was available.",
    });
  }

  if (replyTranscript) {
    try {
      const translated = await sarvam.translate({
        text: replyTranscript,
        sourceLanguageCode: "ml-IN",
        targetLanguageCode: "en-IN",
      });
      replyEnglish = translated.translatedText;
      steps.push({ product: "Mayura", name: "Malayalam to English", status: "pass", error: null });
    } catch (error) {
      steps.push({ product: "Mayura", name: "Malayalam to English", status: "fail", error: failMessage(error) });
    }
  } else {
    steps.push({
      product: "Mayura",
      name: "Malayalam to English",
      status: "skipped",
      error: "No Malayalam transcript was available.",
    });
  }

  if (replyEnglish && replyTranscript) {
    try {
      const chat = await sarvam.summarizeReply({
        englishTranslation: replyEnglish,
        nativeTranscript: replyTranscript,
      });
      parseSummaryPayload(chat.content);
      steps.push({ product: "Sarvam 105B", name: "Reply summary", status: "pass", error: null });
    } catch (error) {
      steps.push({ product: "Sarvam 105B", name: "Reply summary", status: "fail", error: failMessage(error) });
    }
  } else {
    steps.push({
      product: "Sarvam 105B",
      name: "Reply summary",
      status: "skipped",
      error: "No English reply translation was available.",
    });
  }

  const result: SelfTestResult = {
    mode: "live",
    ranAt: new Date(now).toISOString(),
    reused: false,
    notice: "Live self-test. Short clips only. The API key is not shown.",
    steps,
  };

  await sql(
    "insert into self_tests (id, stage, started_at, finished_at, mode, result) values ($1, $2, $3, $4, 'live', $5::jsonb)",
    [newToken(), stage, result.ranAt, new Date(now).toISOString(), JSON.stringify(result)],
  );
  return result;
}
