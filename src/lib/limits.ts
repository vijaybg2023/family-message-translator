import { DEMO_HOURLY_IP_CAP, LIVE_DAILY_PIPELINE_CAP, LIVE_HOURLY_IP_CAP } from "./config";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

function hit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

export function allowCreate(ip: string, live: boolean): boolean {
  if (live) {
    const daily = hit("live-daily", LIVE_DAILY_PIPELINE_CAP, 24 * 60 * 60 * 1000);
    const hourly = hit(`live-ip:${ip}`, LIVE_HOURLY_IP_CAP, 60 * 60 * 1000);
    return daily && hourly;
  }
  return hit(`demo-ip:${ip}`, DEMO_HOURLY_IP_CAP, 60 * 60 * 1000);
}

export function resetLimitsForTests(): void {
  buckets.clear();
}
