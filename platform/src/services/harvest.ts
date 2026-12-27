export interface ActiveSpray {
  spray_id: string;
  ingredient: string | null;
  sprayed_on: string; // YYYY-MM-DD
  status: "registered" | "restricted" | "banned" | "not_approved" | "unknown";
  wait_days: number | null;
  corrected_at: string | null;
  recheck_changed?: "since_banned" | "label_changed" | null;
}

export interface HarvestWindow {
  spray_id: string;
  ingredient: string | null;
  sprayed_on: string;
  wait_days: number | null;
  ends_on: string | null;
}

export interface HarvestResult {
  status: "no_sprays" | "unknown" | "dated";
  ready_after: string | null;
  reason: "unknown_wait" | "not_registered" | "since_banned" | "label_changed" | "recheck_unavailable" | null;
  windows: HarvestWindow[];
}

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Single source of truth for harvest readiness (Section 3.6).
 * Only active (non-corrected) sprays participate.
 * A null wait_days means unknown, never 0.
 */
export function computeHarvest(
  sprays: ActiveSpray[],
  options?: { recheckUnavailable?: boolean },
): HarvestResult {
  const active = sprays.filter((s) => s.corrected_at === null);
  if (active.length === 0) {
    return { status: "no_sprays", ready_after: null, reason: null, windows: [] };
  }

  const windows: HarvestWindow[] = active.map((s) => {
    const ends_on =
      s.status === "registered" && s.wait_days !== null && !s.recheck_changed
        ? addDays(s.sprayed_on, s.wait_days)
        : null;
    return {
      spray_id: s.spray_id,
      ingredient: s.ingredient,
      sprayed_on: s.sprayed_on,
      wait_days: s.wait_days,
      ends_on,
    };
  });

  if (options?.recheckUnavailable) {
    return { status: "unknown", ready_after: null, reason: "recheck_unavailable", windows };
  }

  for (const s of active) {
    if (s.recheck_changed === "since_banned") {
      return { status: "unknown", ready_after: null, reason: "since_banned", windows };
    }
    if (s.recheck_changed === "label_changed") {
      return { status: "unknown", ready_after: null, reason: "label_changed", windows };
    }
  }

  for (const s of active) {
    if (s.status !== "registered") {
      return { status: "unknown", ready_after: null, reason: "not_registered", windows };
    }
  }

  for (const s of active) {
    if (s.wait_days === null) {
      return { status: "unknown", ready_after: null, reason: "unknown_wait", windows };
    }
  }

  let latest = windows[0].ends_on as string;
  for (const w of windows) {
    if (w.ends_on && w.ends_on > latest) {
      latest = w.ends_on;
    }
  }

  return { status: "dated", ready_after: latest, reason: null, windows };
}
