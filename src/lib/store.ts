import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { RETENTION_DAYS } from "./config";
import { sql } from "./db";
import type { LanguageCode } from "./languages";
import { currentStage, type AppStage } from "./stage";

export type AudioRef = {
  file: string;
  mimeType: string;
  durationMs: number | null;
};

export type ReplyRecord = {
  id: string;
  createdAt: string;
  originalAudio: AudioRef;
  transcript: string;
  translationEn: string;
  summary: string | null;
  questions: string[];
  summaryNote: string | null;
  source: "demo" | "sarvam";
};

export type MessageRecord = {
  id: string;
  stage: AppStage;
  clientMessageId: string;
  shareToken: string;
  senderSecretHash: string;
  createdAt: string;
  expiresAt: string;
  language: LanguageCode;
  mode: "demo" | "live";
  status: "recorded" | "processing" | "ready" | "shared";
  originalAudio: AudioRef;
  transcript: string | null;
  translation: string | null;
  spokenAudio: AudioRef | null;
  spokenSource: "demo" | "sarvam" | null;
  reply: ReplyRecord | null;
};

type MessageRow = {
  id: string;
  stage: string;
  client_message_id: string;
  share_token: string;
  sender_secret_hash: string;
  created_at: Date | string;
  expires_at: Date | string;
  language: LanguageCode;
  mode: "demo" | "live";
  status: MessageRecord["status"];
  original_audio_id: string;
  original_mime: string;
  original_duration_ms: number | null;
  transcript: string | null;
  translation: string | null;
  spoken_audio_id: string | null;
  spoken_mime: string | null;
  spoken_duration_ms: number | null;
  spoken_source: "demo" | "sarvam" | null;
  reply_id: string | null;
  reply_created_at: Date | string | null;
  reply_audio_id: string | null;
  reply_mime: string | null;
  reply_duration_ms: number | null;
  reply_transcript: string | null;
  reply_translation_en: string | null;
  reply_summary: string | null;
  reply_questions: string[] | string | null;
  reply_summary_note: string | null;
  reply_source: "demo" | "sarvam" | null;
};

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function questionsOf(value: string[] | string | null): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function toRecord(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    stage: currentStage(row.stage),
    clientMessageId: row.client_message_id,
    shareToken: row.share_token,
    senderSecretHash: row.sender_secret_hash,
    createdAt: iso(row.created_at),
    expiresAt: iso(row.expires_at),
    language: row.language,
    mode: row.mode,
    status: row.status,
    originalAudio: {
      file: row.original_audio_id,
      mimeType: row.original_mime,
      durationMs: row.original_duration_ms,
    },
    transcript: row.transcript,
    translation: row.translation,
    spokenAudio: row.spoken_audio_id
      ? {
          file: row.spoken_audio_id,
          mimeType: row.spoken_mime || "audio/mpeg",
          durationMs: row.spoken_duration_ms,
        }
      : null,
    spokenSource: row.spoken_source,
    reply:
      row.reply_id && row.reply_audio_id && row.reply_transcript && row.reply_translation_en && row.reply_source
        ? {
            id: row.reply_id,
            createdAt: iso(row.reply_created_at || row.created_at),
            originalAudio: {
              file: row.reply_audio_id,
              mimeType: row.reply_mime || "audio/webm",
              durationMs: row.reply_duration_ms,
            },
            transcript: row.reply_transcript,
            translationEn: row.reply_translation_en,
            summary: row.reply_summary,
            questions: questionsOf(row.reply_questions),
            summaryNote: row.reply_summary_note,
            source: row.reply_source,
          }
        : null,
  };
}

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function secretsMatch(secret: string, hash: string): boolean {
  const actual = Buffer.from(hashSecret(secret), "hex");
  const expected = Buffer.from(hash, "hex");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export function expiryFrom(now = new Date()): string {
  return new Date(now.getTime() + RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

export async function purgeExpired(now = new Date()): Promise<void> {
  const expired = await sql<{ id: string; original_audio_id: string; spoken_audio_id: string | null; reply_audio_id: string | null }>(
    "select id, original_audio_id, spoken_audio_id, reply_audio_id from messages where expires_at <= $1",
    [now.toISOString()],
  );
  for (const row of expired) {
    await sql("delete from messages where id = $1", [row.id]);
    const audioIds = [row.original_audio_id, row.spoken_audio_id, row.reply_audio_id].filter(Boolean);
    for (const audioId of audioIds) {
      await sql("delete from audio_blobs where id = $1", [audioId]);
    }
  }
}

export async function saveAudioFile(file: string, bytes: Buffer, mimeType: string, stage: AppStage): Promise<void> {
  await sql(
    `insert into audio_blobs (id, stage, mime_type, bytes)
     values ($1, $2, $3, $4)
     on conflict (id) do update set bytes = excluded.bytes, mime_type = excluded.mime_type`,
    [file, stage, mimeType, bytes],
  );
}

export async function readAudioFile(file: string): Promise<Buffer> {
  const rows = await sql<{ bytes: Buffer | Uint8Array }>("select bytes from audio_blobs where id = $1", [file]);
  const bytes = rows[0]?.bytes;
  if (!bytes) throw new Error("Audio not found");
  return Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
}

export async function insertMessage(record: MessageRecord): Promise<void> {
  await purgeExpired();
  await sql(
    `insert into messages (
      id, stage, client_message_id, share_token, sender_secret_hash, created_at, expires_at,
      language, mode, status, original_audio_id, original_mime, original_duration_ms
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [
      record.id,
      record.stage,
      record.clientMessageId,
      record.shareToken,
      record.senderSecretHash,
      record.createdAt,
      record.expiresAt,
      record.language,
      record.mode,
      record.status,
      record.originalAudio.file,
      record.originalAudio.mimeType,
      record.originalAudio.durationMs,
    ],
  );
}

export async function findById(id: string, stage?: AppStage): Promise<MessageRecord | undefined> {
  await purgeExpired();
  const rows = stage
    ? await sql<MessageRow>("select * from messages where id = $1 and stage = $2", [id, stage])
    : await sql<MessageRow>("select * from messages where id = $1", [id]);
  return rows[0] ? toRecord(rows[0]) : undefined;
}

export async function findByShareToken(token: string, stage?: AppStage): Promise<MessageRecord | undefined> {
  await purgeExpired();
  const rows = stage
    ? await sql<MessageRow>("select * from messages where share_token = $1 and stage = $2", [token, stage])
    : await sql<MessageRow>("select * from messages where share_token = $1", [token]);
  return rows[0] ? toRecord(rows[0]) : undefined;
}

export async function findByClientMessageId(clientMessageId: string, stage: AppStage): Promise<MessageRecord | undefined> {
  await purgeExpired();
  const rows = await sql<MessageRow>(
    "select * from messages where client_message_id = $1 and stage = $2",
    [clientMessageId, stage],
  );
  return rows[0] ? toRecord(rows[0]) : undefined;
}

export async function updateMessage(
  id: string,
  patch: Partial<{
    status: MessageRecord["status"];
    transcript: string | null;
    translation: string | null;
    spokenAudio: AudioRef | null;
    spokenSource: "demo" | "sarvam" | null;
    reply: ReplyRecord | null;
  }>,
): Promise<MessageRecord> {
  const current = await findById(id);
  if (!current) throw new Error("Message not found");
  const next: MessageRecord = {
    ...current,
    ...patch,
    spokenAudio: patch.spokenAudio === undefined ? current.spokenAudio : patch.spokenAudio,
    reply: patch.reply === undefined ? current.reply : patch.reply,
  };
  await sql(
    `update messages set
      status = $2,
      transcript = $3,
      translation = $4,
      spoken_audio_id = $5,
      spoken_mime = $6,
      spoken_duration_ms = $7,
      spoken_source = $8,
      reply_id = $9,
      reply_created_at = $10,
      reply_audio_id = $11,
      reply_mime = $12,
      reply_duration_ms = $13,
      reply_transcript = $14,
      reply_translation_en = $15,
      reply_summary = $16,
      reply_questions = $17::jsonb,
      reply_summary_note = $18,
      reply_source = $19
    where id = $1`,
    [
      id,
      next.status,
      next.transcript,
      next.translation,
      next.spokenAudio?.file ?? null,
      next.spokenAudio?.mimeType ?? null,
      next.spokenAudio?.durationMs ?? null,
      next.spokenSource,
      next.reply?.id ?? null,
      next.reply?.createdAt ?? null,
      next.reply?.originalAudio.file ?? null,
      next.reply?.originalAudio.mimeType ?? null,
      next.reply?.originalAudio.durationMs ?? null,
      next.reply?.transcript ?? null,
      next.reply?.translationEn ?? null,
      next.reply?.summary ?? null,
      JSON.stringify(next.reply?.questions ?? []),
      next.reply?.summaryNote ?? null,
      next.reply?.source ?? null,
    ],
  );
  const saved = await findById(id);
  if (!saved) throw new Error("Message not found");
  return saved;
}

export async function claimProcessing(id: string): Promise<MessageRecord> {
  await sql(
    "update messages set status = 'processing' where id = $1 and status = 'recorded'",
    [id],
  );
  const message = await findById(id);
  if (!message) throw new Error("Message not found");
  return message;
}

export async function deleteMessage(id: string): Promise<boolean> {
  const message = await findById(id);
  if (!message) return false;
  await sql("delete from messages where id = $1", [id]);
  const audioIds = [message.originalAudio.file, message.spokenAudio?.file, message.reply?.originalAudio.file].filter(
    (value): value is string => Boolean(value),
  );
  for (const audioId of audioIds) {
    await sql("delete from audio_blobs where id = $1", [audioId]);
  }
  return true;
}

export async function claimOwner(stage: AppStage, sub: string): Promise<string> {
  await sql(
    `insert into app_owner (stage, owner_sub, claimed_at)
     values ($1, $2, now())
     on conflict (stage) do nothing`,
    [stage, sub],
  );
  const rows = await sql<{ owner_sub: string }>("select owner_sub from app_owner where stage = $1", [stage]);
  return rows[0]?.owner_sub ?? sub;
}
