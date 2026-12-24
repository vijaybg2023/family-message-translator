import { MAYURA_MAX_CHARS, TTS_MAX_CHARS, isLiveMode } from "./config";
import { silentWav } from "./demo-audio";
import {
  DEMO_ENGLISH_TRANSCRIPT,
  DEMO_QUESTIONS,
  DEMO_SUMMARY,
  getLanguage,
  type LanguageCode,
} from "./languages";
import {
  createSarvamClient,
  parseSummaryPayload,
  splitForTranslation,
  type SarvamClient,
} from "./sarvam";
import {
  findById,
  mutateStore,
  readAudioFile,
  saveAudioFile,
  type MessageRecord,
} from "./store";

export type PipelineDeps = {
  client?: SarvamClient;
  live?: boolean;
};

function clientFor(deps: PipelineDeps): SarvamClient {
  return deps.client ?? createSarvamClient();
}

function liveFor(deps: PipelineDeps): boolean {
  return deps.live ?? isLiveMode();
}

async function translateAll(
  client: SarvamClient,
  text: string,
  source: string,
  target: string,
): Promise<string> {
  const chunks = splitForTranslation(text, MAYURA_MAX_CHARS);
  const translated: string[] = [];
  for (const chunk of chunks) {
    const result = await client.translate({
      text: chunk,
      sourceLanguageCode: source,
      targetLanguageCode: target,
    });
    translated.push(result.translatedText);
  }
  return translated.join(" ");
}

async function speak(
  client: SarvamClient,
  text: string,
  language: LanguageCode,
): Promise<{ audio: Buffer; mimeType: string }> {
  const languageInfo = getLanguage(language);
  const clipped = text.length > TTS_MAX_CHARS ? text.slice(0, TTS_MAX_CHARS) : text;
  return client.textToSpeech({
    text: clipped,
    languageCode: language,
    speaker: languageInfo.speaker,
  });
}

const outboundLocks = new Map<string, Promise<MessageRecord>>();
const replyLocks = new Map<string, Promise<MessageRecord>>();

export async function processOutbound(id: string, deps: PipelineDeps = {}): Promise<MessageRecord> {
  const pending = outboundLocks.get(id);
  if (pending) return pending;
  const work = processOutboundOnce(id, deps).finally(() => outboundLocks.delete(id));
  outboundLocks.set(id, work);
  return work;
}

async function processOutboundOnce(id: string, deps: PipelineDeps): Promise<MessageRecord> {
  const existing = await findById(id);
  if (!existing) throw new Error("Message not found");
  if (existing.status === "ready" || existing.status === "shared") return existing;

  const claimed = await mutateStore((store) => {
    const message = store.messages.find((item) => item.id === id);
    if (!message) throw new Error("Message not found");
    if (message.status === "ready" || message.status === "shared") return message;
    if (message.status === "processing") return message;
    message.status = "processing";
    return message;
  });

  if (claimed.status === "ready" || claimed.status === "shared") return claimed;
  if (claimed.status === "processing" && claimed.transcript && claimed.translation && claimed.spokenAudio) {
    return mutateStore((store) => {
      const message = store.messages.find((item) => item.id === id);
      if (!message) throw new Error("Message not found");
      message.status = "ready";
      return message;
    });
  }

  try {
    const language = getLanguage(claimed.language);
    let transcript: string;
    let translation: string;
    let spoken: Buffer;
    let mimeType: string;
    let spokenSource: "demo" | "sarvam";

    if (!liveFor(deps)) {
      transcript = DEMO_ENGLISH_TRANSCRIPT;
      translation = language.demoOutbound;
      spoken = silentWav(1200);
      mimeType = "audio/wav";
      spokenSource = "demo";
    } else {
      const client = clientFor(deps);
      const audio = await readAudioFile(claimed.originalAudio.file);
      const stt = await client.speechToText({
        audio,
        filename: claimed.originalAudio.file,
        mimeType: claimed.originalAudio.mimeType,
        languageCode: "en-IN",
      });
      transcript = stt.transcript;
      translation = await translateAll(client, transcript, "en-IN", claimed.language);
      const tts = await speak(client, translation, claimed.language);
      spoken = tts.audio;
      mimeType = tts.mimeType;
      spokenSource = "sarvam";
    }

    const spokenFile = `${claimed.id}-spoken.${mimeType === "audio/wav" ? "wav" : "mp3"}`;
    await saveAudioFile(spokenFile, spoken);

    return mutateStore((store) => {
      const message = store.messages.find((item) => item.id === id);
      if (!message) throw new Error("Message not found");
      message.transcript = transcript;
      message.translation = translation;
      message.spokenAudio = {
        file: spokenFile,
        mimeType,
        durationMs: null,
      };
      message.spokenSource = spokenSource;
      message.status = "ready";
      return message;
    });
  } catch (error) {
    await mutateStore((store) => {
      const message = store.messages.find((item) => item.id === id);
      if (message && message.status === "processing") message.status = "recorded";
    });
    throw error;
  }
}

export async function processReply(
  id: string,
  replyAudio: { file: string; mimeType: string; durationMs: number | null },
  deps: PipelineDeps = {},
): Promise<MessageRecord> {
  const pending = replyLocks.get(id);
  if (pending) return pending;
  const work = processReplyOnce(id, replyAudio, deps).finally(() => replyLocks.delete(id));
  replyLocks.set(id, work);
  return work;
}

async function processReplyOnce(
  id: string,
  replyAudio: { file: string; mimeType: string; durationMs: number | null },
  deps: PipelineDeps,
): Promise<MessageRecord> {
  const existing = await findById(id);
  if (!existing) throw new Error("Message not found");
  if (existing.reply) return existing;
  if (existing.status !== "shared" && existing.status !== "ready") {
    throw new Error("This message is not ready for a reply.");
  }

  const language = getLanguage(existing.language);
  let transcript: string;
  let translationEn: string;
  let summary: string | null;
  let questions: string[];
  let summaryNote: string | null;
  let source: "demo" | "sarvam";

  if (!liveFor(deps)) {
    transcript = language.demoReplyNative;
    translationEn = language.demoReplyEnglish;
    summary = DEMO_SUMMARY;
    questions = DEMO_QUESTIONS;
    summaryNote = "Demo summary. This is sample text, not Sarvam 105B output.";
    source = "demo";
  } else {
    const client = clientFor(deps);
    const audio = await readAudioFile(replyAudio.file);
    const stt = await client.speechToText({
      audio,
      filename: replyAudio.file,
      mimeType: replyAudio.mimeType,
      languageCode: existing.language,
    });
    transcript = stt.transcript;
    translationEn = await translateAll(client, transcript, existing.language, "en-IN");
    source = "sarvam";
    try {
      const chat = await client.summarizeReply({
        englishTranslation: translationEn,
        nativeTranscript: transcript,
      });
      const parsed = parseSummaryPayload(chat.content);
      summary = parsed.summary;
      questions = parsed.questions;
      summaryNote = null;
    } catch {
      summary = null;
      questions = [];
      summaryNote = "The reply was translated, but a summary could not be prepared. Nothing was added beyond the translation.";
    }
  }

  return mutateStore((store) => {
    const message = store.messages.find((item) => item.id === id);
    if (!message) throw new Error("Message not found");
    if (message.reply) return message;
    message.reply = {
      id: `${message.id}-reply`,
      createdAt: new Date().toISOString(),
      originalAudio: replyAudio,
      transcript,
      translationEn,
      summary,
      questions,
      summaryNote,
      source,
    };
    return message;
  });
}
