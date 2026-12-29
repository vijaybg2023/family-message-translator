import { afterEach, describe, expect, it } from "vitest";
import { optionalViewer } from "../src/lib/viewer";

const originalAppId = process.env.CURSOR_APP_ID;
const originalVercel = process.env.VERCEL;

afterEach(() => {
  if (originalAppId === undefined) delete process.env.CURSOR_APP_ID;
  else process.env.CURSOR_APP_ID = originalAppId;
  if (originalVercel === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = originalVercel;
});

describe("optional viewer", () => {
  it("treats a published request with no identity header as an anonymous production visitor", async () => {
    process.env.CURSOR_APP_ID = "app_public_test";
    delete process.env.VERCEL;
    const viewer = await optionalViewer(new Request("https://example.test/api/status"));
    expect(viewer).toEqual({ sub: null, stage: "production", kind: "anonymous" });
  });
});
