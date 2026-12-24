export const RETENTION_DAYS = 7;
export const MAX_RECORDING_SECONDS = 30;
export const MAX_UPLOAD_BYTES = 2_500_000;
export const MAYURA_MAX_CHARS = 1000;
export const TTS_MAX_CHARS = 2500;
export const LIVE_DAILY_PIPELINE_CAP = 20;
export const LIVE_HOURLY_IP_CAP = 8;
export const DEMO_HOURLY_IP_CAP = 40;
export const MAX_REPLIES_PER_MESSAGE = 1;

export const SARVAM_BASE_URL = "https://api.sarvam.ai";

export function readSarvamApiKey(): string | undefined {
  const value = process.env.SARVAM_API_KEY?.trim();
  return value ? value : undefined;
}

export function isLiveMode(): boolean {
  return Boolean(readSarvamApiKey());
}

export function dataDir(): string {
  return process.env.DATA_DIR?.trim() || "data";
}
