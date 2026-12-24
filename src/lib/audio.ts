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

function wavDurationSeconds(bytes: Buffer): number | null {
  if (bytes.length < 44 || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WAVE") {
    return null;
  }
  let offset = 12;
  let byteRate = 0;
  let dataSize = 0;
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    if (id === "fmt " && offset + 16 <= bytes.length) {
      byteRate = bytes.readUInt32LE(offset + 16);
    }
    if (id === "data") {
      dataSize = size;
      break;
    }
    offset += 8 + size + (size % 2);
  }
  if (!byteRate || !dataSize) return null;
  return dataSize / byteRate;
}

function readBox(bytes: Buffer, offset: number): { type: string; size: number; header: number } | null {
  if (offset + 8 > bytes.length) return null;
  let size = bytes.readUInt32BE(offset);
  const type = bytes.toString("ascii", offset + 4, offset + 8);
  let header = 8;
  if (size === 1) {
    if (offset + 16 > bytes.length) return null;
    size = Number(bytes.readBigUInt64BE(offset + 8));
    header = 16;
  } else if (size === 0) {
    size = bytes.length - offset;
  }
  if (size < header) return null;
  return { type, size, header };
}

function mp4DurationSeconds(bytes: Buffer): number | null {
  const visit = (start: number, end: number): number | null => {
    let offset = start;
    while (offset + 8 <= end) {
      const box = readBox(bytes, offset);
      if (!box || offset + box.size > end) return null;
      if (box.type === "moov") {
        const nested = visit(offset + box.header, offset + box.size);
        if (nested !== null) return nested;
      }
      if (box.type === "mvhd") {
        const version = bytes[offset + box.header];
        if (version === 1) {
          if (offset + box.header + 32 > bytes.length) return null;
          const timescale = bytes.readUInt32BE(offset + box.header + 20);
          const duration = Number(bytes.readBigUInt64BE(offset + box.header + 24));
          return timescale ? duration / timescale : null;
        }
        if (offset + box.header + 24 > bytes.length) return null;
        const timescale = bytes.readUInt32BE(offset + box.header + 12);
        const duration = bytes.readUInt32BE(offset + box.header + 16);
        return timescale ? duration / timescale : null;
      }
      offset += box.size;
    }
    return null;
  };
  return visit(0, bytes.length);
}

function webmDurationSeconds(bytes: Buffer): number | null {
  // Duration is element 0x4489 inside Segment Info. TimecodeScale defaults to 1,000,000 ns.
  let timecodeScale = 1_000_000;
  const scaleIndex = bytes.indexOf(Buffer.from([0x2a, 0xd7, 0xb1]));
  if (scaleIndex >= 0 && scaleIndex + 4 < bytes.length) {
    const lengthByte = bytes[scaleIndex + 3];
    const length = lengthByte & 0x7f;
    if (length > 0 && length <= 8 && scaleIndex + 4 + length <= bytes.length) {
      let value = 0;
      for (let i = 0; i < length; i += 1) value = value * 256 + bytes[scaleIndex + 4 + i];
      if (value > 0) timecodeScale = value;
    }
  }
  const durationIndex = bytes.indexOf(Buffer.from([0x44, 0x89]));
  if (durationIndex < 0 || durationIndex + 3 >= bytes.length) return null;
  const lengthByte = bytes[durationIndex + 2];
  const length = lengthByte & 0x7f;
  if (length !== 4 && length !== 8) return null;
  if (durationIndex + 3 + length > bytes.length) return null;
  const raw =
    length === 4
      ? bytes.readFloatBE(durationIndex + 3)
      : bytes.readDoubleBE(durationIndex + 3);
  if (!Number.isFinite(raw) || raw <= 0) return null;
  return (raw * timecodeScale) / 1_000_000_000;
}

export function probeDurationSeconds(bytes: Buffer, mimeType: string): number | null {
  const mime = normalizeMime(mimeType);
  if (mime.includes("wav") || bytes.toString("ascii", 0, 4) === "RIFF") return wavDurationSeconds(bytes);
  if (mime.includes("mp4") || mime.includes("m4a") || mime.includes("aac")) return mp4DurationSeconds(bytes);
  if (mime.includes("webm") || bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) {
    return webmDurationSeconds(bytes);
  }
  return wavDurationSeconds(bytes) ?? mp4DurationSeconds(bytes) ?? webmDurationSeconds(bytes);
}

export async function assertDuration(bytes: Buffer, mimeType: string, claimedMs?: number): Promise<number | null> {
  const probed = probeDurationSeconds(bytes, mimeType);
  const claimedSeconds = typeof claimedMs === "number" && Number.isFinite(claimedMs) ? claimedMs / 1000 : null;
  const seconds = probed ?? claimedSeconds;
  if (seconds === null) {
    throw new Error("Could not check the recording length. Please record again.");
  }
  if (seconds > MAX_RECORDING_SECONDS + 0.75) {
    throw new Error("Recordings must be 30 seconds or shorter.");
  }
  if (probed !== null && claimedSeconds !== null && claimedSeconds > MAX_RECORDING_SECONDS + 0.75) {
    throw new Error("Recordings must be 30 seconds or shorter.");
  }
  return Math.round(seconds * 1000);
}
