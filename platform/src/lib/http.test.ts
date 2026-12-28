import { describe, expect, it } from "vitest";
import { dateOnlySchema, formatDateOnly, isValidDateOnly, uuidSchema } from "./http.js";

describe("http validation helpers", () => {
  it("accepts real calendar dates and rejects invalid ones like 2026-02-31", () => {
    expect(isValidDateOnly("2026-01-01")).toBe(true);
    expect(isValidDateOnly("2026-08-12")).toBe(true);
    expect(isValidDateOnly("2026-02-31")).toBe(false);
    expect(isValidDateOnly("2026-13-01")).toBe(false);
    expect(dateOnlySchema.safeParse("2026-02-31").success).toBe(false);
    expect(dateOnlySchema.safeParse("2026-08-12").success).toBe(true);
  });

  it("formats local Date objects without shifting a day", () => {
    const d = new Date(2026, 0, 1); // 2026-01-01 local midnight
    expect(formatDateOnly(d)).toBe("2026-01-01");
    expect(formatDateOnly("2026-01-01T00:00:00.000Z")).toBe("2026-01-01");
    expect(formatDateOnly(null)).toBeNull();
  });

  it("rejects malformed UUID path parameters", () => {
    expect(uuidSchema.safeParse("abc").success).toBe(false);
    expect(uuidSchema.safeParse("550e8400-e29b-41d4-a716-446655440000").success).toBe(true);
  });
});
