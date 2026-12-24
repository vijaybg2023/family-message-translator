import { beforeEach, describe, expect, it } from "vitest";
import { resetLocalDbForTests } from "../src/lib/db";
import { allowCreate } from "../src/lib/limits";

beforeEach(async () => {
  await resetLocalDbForTests();
});

describe("usage limits", () => {
  it("keeps the live hourly cap in the database", async () => {
    for (let i = 0; i < 8; i += 1) {
      expect(await allowCreate("1.1.1.1", true, "production")).toBe(true);
    }
    expect(await allowCreate("1.1.1.1", true, "production")).toBe(false);
    expect(await allowCreate("1.1.1.1", true, "preview")).toBe(true);
  });
});
