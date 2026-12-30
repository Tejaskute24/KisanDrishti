"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useNetworkQuality } from "@/lib/useNetworkQuality";
import type { Lang } from "@/lib/types";

// All three landing experiences are dynamically imported ONLY when selected.
// Under low connectivity or offline, zero Three.js / Field / Pouch bundles are fetched.
const DesktopFieldLanding = dynamic(
  () => import("@/components/field/FieldLanding"),
  { ssr: false }
);
const MobilePouchLanding = dynamic(
  () => import("@/components/MobileLanding"),
  { ssr: false }
);
const CinematicStillLanding = dynamic(
  () => import("@/components/lite/CinematicStillLanding"),
  { ssr: false }
);

function OfflineFallbackView({
  onRetry,
}: {
  onRetry: () => void;
}) {
  return (
    <div
      className="ksl-offline-shell"
      lang="en"
      style={{
        minHeight: "100vh",
        background: "#173f31",
        color: "#f7f4e8",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        fontFamily: '"Mukta", Arial, sans-serif',
      }}
    >
      <div
        className="ksl-offline-note"
        role="status"
        style={{
          background: "#102c22",
          borderBottom: "1px solid rgba(247, 244, 232, 0.18)",
          padding: "12px max(6%, calc((100% - 1220px) / 2))",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
          fontSize: 15,
        }}
      >
        <span>
          You appear to be offline. Online label checks, spray logging, and sign-in are unavailable right now.
        </span>
        <button
          type="button"
          onClick={onRetry}
          style={{
            background: "#f7f4e8",
            color: "#173f31",
            border: 0,
            borderRadius: 3,
            minHeight: 44,
            padding: "0 18px",
            fontWeight: 700,
            fontSize: 14,
            cursor: "pointer",
          }}
        >
          Retry connection
        </button>
      </div>

      <main
        style={{
          padding: "10vh max(6%, calc((100% - 1220px) / 2))",
          maxWidth: 900,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontSize: 12,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "#f3e6c8",
            marginBottom: 18,
          }}
        >
          <span
            aria-hidden="true"
            style={{ width: 32, height: 1, background: "#c49a4b", display: "inline-block" }}
          />
          <span>MAHARASHTRA / FIELD GUIDE</span>
        </div>
        <h1
          style={{
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: "clamp(48px, 7.6vw, 96px)",
            lineHeight: 0.96,
            fontWeight: 400,
            margin: "0 0 22px",
          }}
        >
          Check before
          <br />
          <i style={{ color: "#f5dfb0" }}>you spray.</i>
        </h1>
        <p style={{ fontSize: 18, lineHeight: 1.5, color: "rgba(247,244,232,0.9)", maxWidth: 520, margin: "0 0 20px" }}>
          Cached public summary: Kisan Drishti helps farmers check pesticide labels, keep spray records, and track waiting periods in Marathi, Hindi, and English.
        </p>
        <p style={{ fontSize: 15, lineHeight: 1.5, color: "#a8b69b", maxWidth: 520, margin: 0 }}>
          Verified crop-use records currently cover onion and soybean. Ban checks may apply to other crops. Reconnect before verifying any product label.
        </p>
      </main>

      <footer
        style={{
          borderTop: "1px solid rgba(247, 244, 232, 0.2)",
          padding: "20px max(6%, calc((100% - 1220px) / 2))",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap",
          fontSize: 14,
          color: "#a8b69b",
        }}
      >
        <span style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 700, fontSize: 20, color: "#f7f4e8" }}>
          Kisan Drishti
        </span>
        <span>Offline view · Public information only</span>
      </footer>
    </div>
  );
}

function InitialReadableShell() {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#173f31",
        color: "#f7f4e8",
        padding: "16vh max(6%, calc((100% - 1220px) / 2))",
        fontFamily: 'Georgia, "Times New Roman", serif',
      }}
    >
      <div
        style={{
          fontSize: 12,
          letterSpacing: "0.18em",
          textTransform: "uppercase",
          fontFamily: "Mukta, Arial, sans-serif",
          color: "#f3e6c8",
          marginBottom: 16,
        }}
      >
        MAHARASHTRA / FIELD GUIDE
      </div>
      <h1 style={{ fontSize: "clamp(48px, 7.6vw, 108px)", lineHeight: 0.96, fontWeight: 400, margin: 0 }}>
        Check before
        <br />
        <i style={{ color: "#f5dfb0" }}>you spray.</i>
      </h1>
    </div>
  );
}

export default function LandingExperienceResolver() {
  const router = useRouter();
  const { user, role, lang, setLang } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [isDesktop, setIsDesktop] = useState<boolean | null>(null);
  const [sceneReady, setSceneReady] = useState(false);

  const {
    assessment,
    effectiveExperienceStatus,
    canUpgradeTo3D,
    recheck,
    requestUpgradeTo3D,
  } = useNetworkQuality(sceneReady);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia("(min-width: 960px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      navigator.onLine === false
    ) {
      return;
    }
    const register = () => {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => {
          const worker = reg.active;
          if (!worker) return;
          const loaded = (
            performance.getEntriesByType("resource") as PerformanceResourceTiming[]
          )
            .map((e) => e.name)
            .filter(
              (name) =>
                name.startsWith(window.location.origin) &&
                !name.includes("/api/") &&
                (name.includes("/_next/static/") ||
                  name.includes("/kd-lite/") ||
                  name.includes("/icon.svg"))
            );
          worker.postMessage({
            type: "CACHE_PUBLIC_ASSETS",
            urls: Array.from(new Set(["/", ...loaded])),
          });
        })
        .catch(() => undefined);
    };
    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
      return () => window.removeEventListener("load", register);
    }
  }, []);

  const onFarmer = useCallback(() => {
    if (user && role === "farmer") {
      router.push("/home");
    } else {
      router.push("/sign-in?tab=farmer");
    }
  }, [user, role, router]);

  const onOrganisation = useCallback(() => {
    if (user && (role === "fpo" || role === "buyer")) {
      router.push("/org");
    } else {
      router.push("/sign-in?tab=org");
    }
  }, [user, role, router]);

  const onLanguage = useCallback(
    (code: Lang) => {
      void setLang(code, false);
    },
    [setLang]
  );

  const onHelp = useCallback(() => {
    router.push("/help");
  }, [router]);

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  if (!mounted || !assessment || isDesktop === null) {
    return <InitialReadableShell />;
  }

  // Optional explicit query override for QA testing (?view=lite) without faking normal users
  const forceLite =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("view") === "lite";

  // 1. Offline -> self-contained cached public offline experience (zero extra chunk loads)
  if (effectiveExperienceStatus === "offline") {
    return <OfflineFallbackView onRetry={() => void recheck()} />;
  }

  // 2. Confirmed poor internet (ANY device) -> Cinematic Still lightweight landing
  if (effectiveExperienceStatus === "poor" || forceLite) {
    return (
      <CinematicStillLanding
        lang="en"
        canUpgradeTo3D={canUpgradeTo3D}
        onFarmer={onFarmer}
        onOrganisation={onOrganisation}
        onLanguage={onLanguage}
        onUpgradeTo3D={requestUpgradeTo3D}
      />
    );
  }

  // 3. Normal/fast internet + mobile (< 960px) -> preserved interactive 3D pesticide pouch
  if (!isDesktop) {
    return <MobilePouchLanding />;
  }

  // 4. Normal/fast internet + desktop (>= 960px) -> preserved cinematic 3D dawn farm
  return (
    <DesktopFieldLanding
      mobile={<MobilePouchLanding />}
      onFarmer={onFarmer}
      onOrganisation={onOrganisation}
      onLanguage={onLanguage}
      onHelp={onHelp}
      lang={lang}
      assetBase="/kd-field"
      onReady={handleSceneReady}
    />
  );
}
