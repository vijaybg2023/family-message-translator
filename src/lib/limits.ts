import { DEMO_HOURLY_IP_CAP, LIVE_DAILY_PIPELINE_CAP, LIVE_HOURLY_IP_CAP } from "./config";
import { sql } from "./db";
import type { AppStage } from "./stage";

async function hit(stage: AppStage, key: string, limit: number, windowMs: number, now = Date.now()): Promise<boolean> {
  const rows = await sql<{ count: number; reset_at: Date | string }>(
    "select count, reset_at from usage_limits where stage = $1 and bucket = $2",
    [stage, key],
  );
  const current = rows[0];
  const resetAt = current ? new Date(current.reset_at).getTime() : 0;
  if (!current || resetAt <= now) {
    await sql(
      `insert into usage_limits (stage, bucket, count, reset_at)
       values ($1, $2, 1, $3)
       on conflict (stage, bucket) do update set count = 1, reset_at = excluded.reset_at`,
      [stage, key, new Date(now + windowMs).toISOString()],
    );
    return true;
  }
  if (current.count >= limit) return false;
  await sql("update usage_limits set count = count + 1 where stage = $1 and bucket = $2", [stage, key]);
  return true;
}

export async function allowCreate(ip: string, live: boolean, stage: AppStage): Promise<boolean> {
  if (live) {
    const daily = await hit(stage, "live-daily", LIVE_DAILY_PIPELINE_CAP, 24 * 60 * 60 * 1000);
    const hourly = await hit(stage, `live-ip:${ip}`, LIVE_HOURLY_IP_CAP, 60 * 60 * 1000);
    return daily && hourly;
  }
  return hit(stage, `demo-ip:${ip}`, DEMO_HOURLY_IP_CAP, 60 * 60 * 1000);
}
