import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetLocalDbForTests, sql } from "../src/lib/db";
import { createSarvamClient } from "../src/lib/sarvam";
import { runSelfTest } from "../src/lib/self-test";

beforeEach(async () => {
  delete process.env.SARVAM_API_KEY;
  await resetLocalDbForTests();
});

function mockClient(failTranslate = false) {
  const fetchImpl = vi.fn(async (url: string | URL | Request) => {
    const target = String(url);
    if (target.endsWith("/text-to-speech")) {
      return new Response(JSON.stringify({ request_id: "tts", audios: [Buffer.from("clip").toString("base64")] }), {
        status: 200,
      });
    }
    if (target.endsWith("/speech-to-text")) {
      return new Response(JSON.stringify({ request_id: "stt", transcript: "I am home.", language_code: "en-IN" }), {
        status: 200,
      });
    }
    if (target.endsWith("/translate")) {
      if (failTranslate) {
        return new Response(JSON.stringify({ error: { message: "translate failed", code: "bad_request" } }), { status: 400 });
      }
      return new Response(
        JSON.stringify({ request_id: "tr", translated_text: "ഞാൻ വീട്ടിലുണ്ട്.", source_language_code: "en-IN" }),
        { status: 200 },
      );
    }
    if (target.endsWith("/v2/chat/completions")) {
      return new Response(
        JSON.stringify({
          id: "chat",
          choices: [{ message: { content: JSON.stringify({ summary: "They are well.", questions: ["When should I call?", "Is everyone home?"] }) } }],
        }),
        { status: 200 },
      );
    }
    return new Response("unexpected", { status: 500 });
  });
  return {
    fetchImpl,
    client: createSarvamClient({ apiKey: "test-key-not-real", fetchImpl: fetchImpl as unknown as typeof fetch }),
  };
}

describe("owner self-test", () => {
  it("stays in demo mode and does not call Sarvam when no key is set", async () => {
    const result = await runSelfTest("production");
    expect(result.mode).toBe("demo");
    expect(result.notice).toContain("No Sarvam calls");
    expect(result.steps.every((step) => step.status === "skipped")).toBe(true);
    const rows = await sql("select id from self_tests");
    expect(rows).toHaveLength(0);
  });

  it("reports each product and reuses the saved live result", async () => {
    const { client, fetchImpl } = mockClient();
    const first = await runSelfTest("production", client);
    const calls = fetchImpl.mock.calls.length;
    const second = await runSelfTest("production", client);

    expect(first.mode).toBe("live");
    expect(first.steps.every((step) => step.status === "pass")).toBe(true);
    expect(second.reused).toBe(true);
    expect(fetchImpl.mock.calls.length).toBe(calls);
    expect(JSON.stringify(first)).not.toContain("test-key-not-real");
  });

  it("allows one retry after a failed live check, then stops", async () => {
    const failed = mockClient(true);
    const first = await runSelfTest("production", failed.client, Date.now() - 2 * 60 * 60 * 1000);
    expect(first.steps.some((step) => step.status === "fail")).toBe(true);

    await sql("update self_tests set started_at = $1", [new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()]);

    const retry = mockClient();
    const second = await runSelfTest("production", retry.client);
    expect(second.reused).toBe(false);
    expect(retry.fetchImpl.mock.calls.length).toBeGreaterThan(0);

    const third = mockClient();
    const blocked = await runSelfTest("production", third.client);
    expect(blocked.reused).toBe(true);
    expect(third.fetchImpl.mock.calls.length).toBe(0);
  });
});
