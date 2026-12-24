import { RETENTION_DAYS, isLiveMode } from "./config";
import { getLanguage } from "./languages";
import type { MessageRecord } from "./store";

export function publicStatus() {
  const live = isLiveMode();
  return {
    mode: live ? "live" : "demo",
    retentionDays: RETENTION_DAYS,
    maxRecordingSeconds: 30,
    notice: live
      ? "Live mode. Speech, translation, voice, and summaries come from Sarvam."
      : "Demo mode. Sample text and placeholder audio only. This is not Sarvam output.",
  };
}

export function senderView(message: MessageRecord) {
  const language = getLanguage(message.language);
  return {
    id: message.id,
    mode: message.mode,
    status: message.status,
    language: message.language,
    languageName: language.englishName,
    createdAt: message.createdAt,
    expiresAt: message.expiresAt,
    retentionDays: RETENTION_DAYS,
    transcript: message.transcript,
    translation: message.translation,
    spokenSource: message.spokenSource,
    demo: message.mode === "demo",
    sharePath: message.status === "shared" ? `/m/${message.shareToken}` : null,
    reply: message.reply
      ? {
          createdAt: message.reply.createdAt,
          transcript: message.reply.transcript,
          translationEn: message.reply.translationEn,
          summary: message.reply.summary,
          questions: message.reply.questions,
          summaryNote: message.reply.summaryNote,
          source: message.reply.source,
        }
      : null,
  };
}

export function relativeView(message: MessageRecord) {
  const language = getLanguage(message.language);
  return {
    mode: message.mode,
    demo: message.mode === "demo",
    language: message.language,
    speechLang: language.speechLang,
    nativeName: language.nativeName,
    copy: language.relative,
    translation: message.translation,
    spokenSource: message.spokenSource,
    expiresAt: message.expiresAt,
    retentionDays: RETENTION_DAYS,
    replyReceived: Boolean(message.reply),
    ready: message.status === "shared" || message.status === "ready",
  };
}
