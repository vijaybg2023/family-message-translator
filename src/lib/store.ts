import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { RETENTION_DAYS, dataDir } from "./config";
import type { LanguageCode } from "./languages";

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

type StoreShape = {
  messages: MessageRecord[];
};

let queue: Promise<unknown> = Promise.resolve();

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function rootDir(): string {
  return path.resolve(dataDir());
}

function storePath(): string {
  return path.join(rootDir(), "store.json");
}

export function audioDir(): string {
  return path.join(rootDir(), "audio");
}

async function ensureDirs(): Promise<void> {
  await mkdir(audioDir(), { recursive: true });
}

async function readStore(): Promise<StoreShape> {
  await ensureDirs();
  try {
    const raw = await readFile(storePath(), "utf8");
    const parsed = JSON.parse(raw) as StoreShape;
    if (!Array.isArray(parsed.messages)) return { messages: [] };
    return parsed;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return { messages: [] };
    throw error;
  }
}

async function writeStore(store: StoreShape): Promise<void> {
  await ensureDirs();
  const temp = `${storePath()}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(store, null, 2));
  await rename(temp, storePath());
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

async function deleteAudio(ref: AudioRef | null | undefined): Promise<void> {
  if (!ref) return;
  await rm(path.join(audioDir(), ref.file), { force: true });
}

async function purgeExpired(store: StoreShape, now = new Date()): Promise<StoreShape> {
  const kept: MessageRecord[] = [];
  for (const message of store.messages) {
    if (new Date(message.expiresAt).getTime() <= now.getTime()) {
      await deleteAudio(message.originalAudio);
      await deleteAudio(message.spokenAudio);
      await deleteAudio(message.reply?.originalAudio);
    } else {
      kept.push(message);
    }
  }
  return { messages: kept };
}

export async function saveAudioFile(file: string, bytes: Buffer): Promise<void> {
  await ensureDirs();
  const safe = path.basename(file);
  await writeFile(path.join(audioDir(), safe), bytes);
}

export async function readAudioFile(file: string): Promise<Buffer> {
  const safe = path.basename(file);
  return readFile(path.join(audioDir(), safe));
}

export async function mutateStore<T>(fn: (store: StoreShape) => Promise<T> | T): Promise<T> {
  return withLock(async () => {
    const current = await purgeExpired(await readStore());
    const result = await fn(current);
    await writeStore(current);
    return result;
  });
}

export async function listMessages(): Promise<MessageRecord[]> {
  return mutateStore((store) => store.messages);
}

export async function findById(id: string): Promise<MessageRecord | undefined> {
  return mutateStore((store) => store.messages.find((message) => message.id === id));
}

export async function findByShareToken(token: string): Promise<MessageRecord | undefined> {
  return mutateStore((store) => store.messages.find((message) => message.shareToken === token));
}

export async function findByClientMessageId(clientMessageId: string): Promise<MessageRecord | undefined> {
  return mutateStore((store) => store.messages.find((message) => message.clientMessageId === clientMessageId));
}

export async function deleteMessage(id: string): Promise<boolean> {
  return mutateStore(async (store) => {
    const index = store.messages.findIndex((message) => message.id === id);
    if (index < 0) return false;
    const [message] = store.messages.splice(index, 1);
    await deleteAudio(message.originalAudio);
    await deleteAudio(message.spokenAudio);
    await deleteAudio(message.reply?.originalAudio);
    return true;
  });
}
