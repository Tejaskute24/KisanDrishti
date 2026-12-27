import { describe, expect, it } from "vitest";
import { computeHarvest } from "./harvest.js";

describe("computeHarvest", () => {
  it("returns no_sprays when there are no active entries", () => {
    expect(computeHarvest([])).toEqual({
      status: "no_sprays",
      ready_after: null,
      reason: null,
      windows: [],
    });
  });

  it("computes latest wait end: 12 Aug + 31 and 29 Aug + 22 -> 20 Sep", () => {
    const res = computeHarvest([
      {
        spray_id: "1",
        ingredient: "lambda-cyhalothrin",
        sprayed_on: "2026-08-12",
        status: "registered",
        wait_days: 31,
        corrected_at: null,
      },
      {
        spray_id: "2",
        ingredient: "chlorantraniliprole",
        sprayed_on: "2026-08-29",
        status: "registered",
        wait_days: 22,
        corrected_at: null,
      },
    ]);
    expect(res.status).toBe("dated");
    expect(res.ready_after).toBe("2026-09-20");
    expect(res.reason).toBeNull();
  });

  it("returns unknown with no date when any active spray has null wait_days", () => {
    const res = computeHarvest([
      {
        spray_id: "1",
        ingredient: "example",
        sprayed_on: "2026-08-12",
        status: "registered",
        wait_days: null,
        corrected_at: null,
      },
    ]);
    expect(res.status).toBe("unknown");
    expect(res.ready_after).toBeNull();
    expect(res.reason).toBe("unknown_wait");
  });

  it("ignores corrected (undone) sprays", () => {
    const res = computeHarvest([
      {
        spray_id: "1",
        ingredient: "paraquat",
        sprayed_on: "2026-08-12",
        status: "banned",
        wait_days: null,
        corrected_at: "2026-08-13T00:00:00Z",
      },
    ]);
    expect(res.status).toBe("no_sprays");
  });

  it("returns unknown with since_banned when engine recheck flags a ban", () => {
    const res = computeHarvest([
      {
        spray_id: "1",
        ingredient: "old-chem",
        sprayed_on: "2026-08-12",
        status: "registered",
        wait_days: 20,
        corrected_at: null,
        recheck_changed: "since_banned",
      },
    ]);
    expect(res.status).toBe("unknown");
    expect(res.ready_after).toBeNull();
    expect(res.reason).toBe("since_banned");
  });

  it("returns unknown with recheck_unavailable when engine cannot be reached", () => {
    const res = computeHarvest(
      [
        {
          spray_id: "1",
          ingredient: "lambda-cyhalothrin",
          sprayed_on: "2026-08-12",
          status: "registered",
          wait_days: 31,
          corrected_at: null,
        },
      ],
      { recheckUnavailable: true },
    );
    expect(res.status).toBe("unknown");
    expect(res.ready_after).toBeNull();
    expect(res.reason).toBe("recheck_unavailable");
  });
});
