export type NetworkStatus = "offline" | "poor" | "normal";

export type NetworkReason =
  | "offline"
  | "effective_type"
  | "low_downlink"
  | "high_rtt_and_slow_assets"
  | "resource_timing_slow"
  | "default_normal"
  | "connection_api_normal";

export interface NetworkConnectionLike {
  effectiveType?: string;
  downlink?: number; // Mbps
  rtt?: number; // ms
  saveData?: boolean;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export interface NetworkAssessment {
  status: NetworkStatus;
  reason: NetworkReason;
  apiSupported: boolean;
  effectiveType: string | null;
  downlinkMbps: number | null;
  rttMs: number | null;
  saveData: boolean;
  reducedMotion: boolean;
  observedAssetMs: number | null;
  measuredAt: number;
}

/**
 * Configurable heuristics for identifying poor internet connectivity.
 * Single latency spikes or unsupported browsers do NOT force Lite mode.
 */
export const NETWORK_THRESHOLDS = {
  poorEffectiveTypes: new Set(["slow-2g", "2g", "3g"]),
  minDownlinkMbps: 1.5,
  highRttMs: 400,
  slowAssetAvgDurationMs: 1800,
  minSamplesForTimingHeuristic: 2,
  sessionCacheKey: "kd_net_quality_v1",
  sessionCacheTtlMs: 3 * 60 * 1000, // 3 minutes within same tab session
} as const;

export function getBrowserConnection(): NetworkConnectionLike | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as Navigator & {
    connection?: NetworkConnectionLike;
    mozConnection?: NetworkConnectionLike;
    webkitConnection?: NetworkConnectionLike;
  };
  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection ?? null;
}

/**
 * Secondary heuristic using already-loaded lightweight static resources
 * (navigation + same-origin scripts/styles/images). Never downloads extra files
 * and ignores cross-origin API endpoints so a slow backend never triggers Lite mode.
 */
export function measureObservedStaticAssetMs(): number | null {
  if (typeof performance === "undefined" || typeof location === "undefined") {
    return null;
  }
  try {
    const entries = performance.getEntriesByType(
      "resource"
    ) as PerformanceResourceTiming[];
    const sameOriginStatic = entries.filter((e) => {
      if (!e.name.startsWith(location.origin)) return false;
      if (e.name.includes("/api/")) return false;
      if (!e.duration || e.duration <= 0) return false;
      return (
        e.initiatorType === "script" ||
        e.initiatorType === "link" ||
        e.initiatorType === "css" ||
        e.initiatorType === "img"
      );
    });
    if (sameOriginStatic.length < NETWORK_THRESHOLDS.minSamplesForTimingHeuristic) {
      return null;
    }
    const recent = sameOriginStatic.slice(-6);
    const total = recent.reduce((sum, e) => sum + e.duration, 0);
    return Math.round(total / recent.length);
  } catch {
    return null;
  }
}

export function classifyNetwork(): NetworkAssessment {
  const now = Date.now();
  const conn = getBrowserConnection();
  const reducedMotion =
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const saveData = Boolean(conn?.saveData);
  const observedAssetMs = measureObservedStaticAssetMs();

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      status: "offline",
      reason: "offline",
      apiSupported: Boolean(conn),
      effectiveType: conn?.effectiveType ?? null,
      downlinkMbps: typeof conn?.downlink === "number" ? conn.downlink : null,
      rttMs: typeof conn?.rtt === "number" ? conn.rtt : null,
      saveData,
      reducedMotion,
      observedAssetMs,
      measuredAt: now,
    };
  }

  if (conn) {
    const effectiveType = conn.effectiveType ?? null;
    const downlink = typeof conn.downlink === "number" ? conn.downlink : null;
    const rtt = typeof conn.rtt === "number" ? conn.rtt : null;

    if (effectiveType && NETWORK_THRESHOLDS.poorEffectiveTypes.has(effectiveType)) {
      return {
        status: "poor",
        reason: "effective_type",
        apiSupported: true,
        effectiveType,
        downlinkMbps: downlink,
        rttMs: rtt,
        saveData,
        reducedMotion,
        observedAssetMs,
        measuredAt: now,
      };
    }

    if (downlink !== null && downlink > 0 && downlink < NETWORK_THRESHOLDS.minDownlinkMbps) {
      return {
        status: "poor",
        reason: "low_downlink",
        apiSupported: true,
        effectiveType,
        downlinkMbps: downlink,
        rttMs: rtt,
        saveData,
        reducedMotion,
        observedAssetMs,
        measuredAt: now,
      };
    }

    // Require BOTH sustained high RTT AND slow observed static asset delivery
    // so a single transient latency spike does not flip the page to Lite mode.
    if (
      rtt !== null &&
      rtt >= NETWORK_THRESHOLDS.highRttMs &&
      observedAssetMs !== null &&
      observedAssetMs >= NETWORK_THRESHOLDS.slowAssetAvgDurationMs
    ) {
      return {
        status: "poor",
        reason: "high_rtt_and_slow_assets",
        apiSupported: true,
        effectiveType,
        downlinkMbps: downlink,
        rttMs: rtt,
        saveData,
        reducedMotion,
        observedAssetMs,
        measuredAt: now,
      };
    }

    return {
      status: "normal",
      reason: "connection_api_normal",
      apiSupported: true,
      effectiveType,
      downlinkMbps: downlink,
      rttMs: rtt,
      saveData,
      reducedMotion,
      observedAssetMs,
      measuredAt: now,
    };
  }

  // Browser without Network Information API: use secondary Resource Timing heuristic
  // ONLY when there is clear positive evidence of slow static asset delivery.
  if (
    observedAssetMs !== null &&
    observedAssetMs >= NETWORK_THRESHOLDS.slowAssetAvgDurationMs * 1.35
  ) {
    return {
      status: "poor",
      reason: "resource_timing_slow",
      apiSupported: false,
      effectiveType: null,
      downlinkMbps: null,
      rttMs: null,
      saveData,
      reducedMotion,
      observedAssetMs,
      measuredAt: now,
    };
  }

  return {
    status: "normal",
    reason: "default_normal",
    apiSupported: false,
    effectiveType: null,
    downlinkMbps: null,
    rttMs: null,
    saveData,
    reducedMotion,
    observedAssetMs,
    measuredAt: now,
  };
}

export function readCachedNetworkAssessment(): NetworkAssessment | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(NETWORK_THRESHOLDS.sessionCacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NetworkAssessment;
    if (
      !parsed ||
      typeof parsed.measuredAt !== "number" ||
      Date.now() - parsed.measuredAt > NETWORK_THRESHOLDS.sessionCacheTtlMs
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeCachedNetworkAssessment(assessment: NetworkAssessment): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      NETWORK_THRESHOLDS.sessionCacheKey,
      JSON.stringify(assessment)
    );
  } catch {
    // ignore storage errors
  }
}
