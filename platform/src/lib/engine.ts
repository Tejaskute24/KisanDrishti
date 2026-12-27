import type { PlatformConfig } from "../config.js";

export interface RevalidationItem {
  verdict_id: string;
  status: "registered" | "restricted" | "banned" | "not_approved" | "unknown";
  wait_days: number | null;
  changed: null | "since_banned" | "label_changed";
}

export async function revalidateVerdicts(
  config: PlatformConfig,
  verdictIds: string[]
): Promise<{ available: true; items: RevalidationItem[] } | { available: false; items: [] }> {
  if (verdictIds.length === 0) {
    return { available: true, items: [] };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${config.engineUrl}/internal/revalidate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Token": config.internalToken,
      },
      body: JSON.stringify({ verdict_ids: verdictIds }),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { available: false, items: [] };
    }
    const json = (await res.json()) as { ok: boolean; data?: RevalidationItem[] };
    if (!json.ok || !Array.isArray(json.data)) {
      return { available: false, items: [] };
    }
    return { available: true, items: json.data };
  } catch {
    return { available: false, items: [] };
  } finally {
    clearTimeout(timeout);
  }
}
