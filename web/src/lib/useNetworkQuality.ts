"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  classifyNetwork,
  getBrowserConnection,
  writeCachedNetworkAssessment,
  type NetworkAssessment,
  type NetworkStatus,
} from "./networkDetection";

export interface UseNetworkQualityResult {
  assessment: NetworkAssessment | null;
  effectiveExperienceStatus: NetworkStatus;
  canUpgradeTo3D: boolean;
  recheck: () => NetworkAssessment;
  requestUpgradeTo3D: () => void;
}

/**
 * Centralized hook with hysteresis & debouncing:
 * - Re-evaluates fresh on each new visit/refresh.
 * - Never abruptly replaces an already-rendered experience while the user reads.
 * - Offers an optional discreet "View 3D experience" action if connectivity improves.
 */
export function useNetworkQuality(
  sceneAlreadyLoaded: boolean
): UseNetworkQualityResult {
  const [assessment, setAssessment] = useState<NetworkAssessment | null>(null);
  const [lockedStatus, setLockedStatus] = useState<NetworkStatus | null>(null);
  const [canUpgradeTo3D, setCanUpgradeTo3D] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lockedRef = useRef<NetworkStatus | null>(null);
  const loadedRef = useRef(sceneAlreadyLoaded);

  useEffect(() => {
    loadedRef.current = sceneAlreadyLoaded;
  }, [sceneAlreadyLoaded]);

  useEffect(() => {
    lockedRef.current = lockedStatus;
  }, [lockedStatus]);

  const applyEvaluation = useCallback((fresh: NetworkAssessment, isInitial: boolean) => {
    setAssessment(fresh);
    writeCachedNetworkAssessment(fresh);

    if (isInitial || lockedRef.current === null) {
      setLockedStatus(fresh.status);
      lockedRef.current = fresh.status;
      setCanUpgradeTo3D(false);
      return;
    }

    // Completely offline always takes priority for clarity & safety.
    if (fresh.status === "offline") {
      setLockedStatus("offline");
      lockedRef.current = "offline";
      setCanUpgradeTo3D(false);
      return;
    }

    // Recovering from offline: evaluate cleanly.
    if (lockedRef.current === "offline") {
      setLockedStatus(fresh.status);
      lockedRef.current = fresh.status;
      setCanUpgradeTo3D(false);
      return;
    }

    // If user started in Lite mode and connection improves, do NOT hijack their page.
    // Offer a discreet optional "View 3D experience" control instead.
    if (lockedRef.current === "poor" && fresh.status === "normal") {
      setCanUpgradeTo3D(true);
      return;
    }

    // If 3D is STILL loading (not yet loaded) and network degrades to poor, switch gracefully.
    if (lockedRef.current === "normal" && fresh.status === "poor") {
      if (!loadedRef.current) {
        setLockedStatus("poor");
        lockedRef.current = "poor";
      }
      // If already loaded and functional, keep it running without disruptive teardown.
      setCanUpgradeTo3D(false);
    }
  }, []);

  const recheck = useCallback(() => {
    const fresh = classifyNetwork();
    applyEvaluation(fresh, false);
    return fresh;
  }, [applyEvaluation]);

  const requestUpgradeTo3D = useCallback(() => {
    setLockedStatus("normal");
    lockedRef.current = "normal";
    setCanUpgradeTo3D(false);
  }, []);

  useEffect(() => {
    // Immediate fresh evaluation on visit/refresh
    const initial = classifyNetwork();
    applyEvaluation(initial, true);

    const scheduleCheck = () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        const next = classifyNetwork();
        applyEvaluation(next, false);
      }, 650);
    };

    const conn = getBrowserConnection();
    window.addEventListener("online", scheduleCheck);
    window.addEventListener("offline", scheduleCheck);
    conn?.addEventListener?.("change", scheduleCheck);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      window.removeEventListener("online", scheduleCheck);
      window.removeEventListener("offline", scheduleCheck);
      conn?.removeEventListener?.("change", scheduleCheck);
    };
  }, [applyEvaluation]);

  return {
    assessment,
    effectiveExperienceStatus: lockedStatus ?? assessment?.status ?? "normal",
    canUpgradeTo3D,
    recheck,
    requestUpgradeTo3D,
  };
}
