import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { MAX_RECORDING_SECONDS, MAX_UPLOAD_BYTES } from "./config";

const MIME_TO_EXT: Record<string, string> = {
  "audio/webm": "webm",
  "audio/mp4": "mp4",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/wave": "wav",
  "audio/x-wav": "wav",
  "audio/aac": "aac",
  "audio/ogg": "ogg",
  "audio/flac": "flac",
  "video/webm": "webm",
};

export function extensionForMime(mimeType: string): string {
  const base = mimeType.split(";")[0]?.trim().toLowerCase() || "application/octet-stream";
  return MIME_TO_EXT[base] ?? "webm";
}

export function normalizeMime(mimeType: string): string {
  const base = mimeType.split(";")[0]?.trim().toLowerCase();
  if (!base) return "application/octet-stream";
  if (base === "video/webm") return "audio/webm";
  return base;
}

export function assertUploadSize(bytes: Buffer): void {
  if (bytes.length === 0) {
    throw new Error("The recording is empty.");
  }
  if (bytes.length > MAX_UPLOAD_BYTES) {
    throw new Error("The recording is too large. Keep it under 30 seconds.");
  }
}

function runFfprobe(file: string): Promise<number | null> {
  return new Promise((resolve) => {
    const child = spawn("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      file,
    ]);
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += String(chunk);
    });
    child.on("error", () => resolve(null));
    child.on("close", (code) => {
      if (code !== 0) {
        resolve(null);
        return;
      }
      const duration = Number(output.trim());
      resolve(Number.isFinite(duration) ? duration : null);
    });
  });
}

export async function probeDurationSeconds(bytes: Buffer, mimeType: string): Promise<number | null> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "fmt-audio-"));
  const file = path.join(dir, `clip.${extensionForMime(mimeType)}`);
  try {
    await writeFile(file, bytes);
    return await runFfprobe(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function assertDuration(bytes: Buffer, mimeType: string, claimedMs?: number): Promise<number | null> {
  const probed = await probeDurationSeconds(bytes, mimeType);
  const seconds = probed ?? (typeof claimedMs === "number" ? claimedMs / 1000 : null);
  if (seconds !== null && seconds > MAX_RECORDING_SECONDS + 0.75) {
    throw new Error("Recordings must be 30 seconds or shorter.");
  }
  return seconds === null ? null : Math.round(seconds * 1000);
}
