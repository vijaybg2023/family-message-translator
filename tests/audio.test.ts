import { describe, expect, it } from "vitest";
import { assertDuration, probeDurationSeconds } from "../src/lib/audio";
import { silentWav } from "../src/lib/demo-audio";

describe("recording length", () => {
  it("reads WAV duration without ffprobe", async () => {
    const bytes = silentWav(1200);
    expect(probeDurationSeconds(bytes, "audio/wav")).toBeCloseTo(1.2, 2);
    await expect(assertDuration(bytes, "audio/wav")).resolves.toBe(1200);
  });

  it("rejects a recording longer than 30 seconds", async () => {
    const bytes = silentWav(32000);
    await expect(assertDuration(bytes, "audio/wav", 32000)).rejects.toThrow("30 seconds");
  });

  it("uses the browser duration only when the file itself cannot be read", async () => {
    const bytes = Buffer.from("not-an-audio-file");
    await expect(assertDuration(bytes, "audio/webm", 2500)).resolves.toBe(2500);
    await expect(assertDuration(bytes, "audio/webm")).rejects.toThrow("Could not check the recording length");
    await expect(assertDuration(bytes, "audio/webm", 45000)).rejects.toThrow("30 seconds");
  });
});
