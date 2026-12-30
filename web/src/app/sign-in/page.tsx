"use client";

import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  EyeIcon,
  EyeOffIcon,
  MailIcon,
} from "@/components/Icons";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { DISTRICTS } from "@/lib/districts";
import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

function SignInInner() {
  const router = useRouter();
  const params = useSearchParams();
  const {
    ready,
    user,
    role,
    lang: ctxLang,
    district: ctxDistrict,
    setLang,
    setDistrict,
    startFarmerAccount,
    signInOrg,
    enablePreviewMode,
  } = useAuth();

  const initialTab = params.get("tab") === "org" ? "org" : "farmer";
  const [tab, setTab] = useState<"farmer" | "org">(initialTab);
  const [selectedLang, setSelectedLang] = useState<Lang>(
    (params.get("lang") as Lang) || ctxLang || "mr"
  );
  const [selectedDistrict, setSelectedDistrict] = useState<string>(
    ctxDistrict || "Nashik"
  );

  // Org login form
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const qTab = params.get("tab");
    if (qTab === "org" || qTab === "farmer") setTab(qTab);
    const qLang = params.get("lang");
    if (qLang === "mr" || qLang === "hi" || qLang === "en") {
      setSelectedLang(qLang);
    }
  }, [params]);

  // Returning signed-in user bypasses onboarding
  useEffect(() => {
    if (!ready || !user || !role) return;
    if (params.get("preview") === "sample") return;
    if (role === "farmer") router.replace("/home");
    else router.replace("/org");
  }, [ready, user, role, params, router]);

  const d = t(selectedLang);

  const handleLangPick = (next: Lang) => {
    setSelectedLang(next);
    void setLang(next, false);
  };

  const handleFarmerStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      await setDistrict(selectedDistrict, false);
      await startFarmerAccount(selectedLang, selectedDistrict);
      router.push("/home");
    } catch (err) {
      if (err instanceof ApiError && err.code === "RATE_LIMITED") {
        setErrorMsg(d.rateLimited);
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : d.errorGeneric
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleOrgSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg("Enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      const nextRole = await signInOrg(email.trim(), password);
      if (nextRole === "farmer") router.push("/home");
      else router.push("/org");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "RATE_LIMITED" || err.status === 429) {
          setErrorMsg(d.rateLimited);
        } else if (err.code === "UNAUTHENTICATED" || err.status === 401) {
          setErrorMsg(d.badCreds);
        } else {
          setErrorMsg(d.errorGeneric);
        }
      } else {
        setErrorMsg(d.errorGeneric);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="kd-split">
      {/* Desktop Left Photo Pane */}
      <div className="kd-split-photo">
        <Brand href="/" />
      </div>

      {/* Mobile Header + Photo */}
      <div className="kd-auth-mobile-header">
        <Brand href="/" />
      </div>
      <div
        className={`kd-auth-mobile-photo${tab === "org" ? " org" : ""}`}
        aria-hidden="true"
      />

      {/* Form Pane */}
      <div className="kd-split-form-wrap">
        <h1 className="kd-h1" style={{ marginTop: 0 }}>
          {tab === "farmer" ? d.getStarted : t("en").welcomeBack}
        </h1>

        <div className="kd-tabs" role="tablist" aria-label="Account type">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "farmer"}
            className={`kd-tab${tab === "farmer" ? " selected" : ""}`}
            onClick={() => {
              setTab("farmer");
              setErrorMsg(null);
            }}
          >
            {t("en").farmerTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "org"}
            className={`kd-tab${tab === "org" ? " selected" : ""}`}
            onClick={() => {
              setTab("org");
              setErrorMsg(null);
            }}
          >
            {t("en").orgTab}
          </button>
        </div>

        {tab === "farmer" ? (
          <form onSubmit={(e) => void handleFarmerStart(e)}>
            <b style={{ display: "block", marginBottom: 8 }}>{d.chooseLang}</b>
            <div className="kd-grid-3">
              {(["mr", "hi", "en"] as Lang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`kd-btn${selectedLang === code ? "" : " alt"}`}
                  aria-pressed={selectedLang === code}
                  onClick={() => handleLangPick(code)}
                >
                  {code === "mr" ? "मराठी" : code === "hi" ? "हिंदी" : "English"}
                </button>
              ))}
            </div>

            <label className="kd-label" htmlFor="farmer-district">
              {d.chooseDistrict}
            </label>
            <div className="kd-input-wrap">
              <select
                id="farmer-district"
                className="kd-select"
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
              >
                {DISTRICTS.map((dist) => (
                  <option key={dist.id} value={dist.id}>
                    {dist[selectedLang]}
                  </option>
                ))}
              </select>
              <span className="kd-input-icon">
                <ChevronDownIcon />
              </span>
            </div>

            {errorMsg && (
              <div className="kd-error-box" role="alert">
                {errorMsg}
              </div>
            )}

            <button type="submit" className="kd-btn" disabled={busy}>
              <ArrowRightIcon />
              <span>{busy ? d.signingIn : d.startBtn}</span>
            </button>

            <p className="kd-p" style={{ marginTop: 12 }}>
              {d.deviceNotice}
            </p>

            <section className="kd-section" style={{ marginTop: 22, paddingTop: 18 }}>
              <span className="kd-eyebrow" style={{ marginBottom: 8 }}>
                Preview UI · Demo logins
              </span>
              <div className="kd-grid-3">
                <button
                  type="button"
                  className="kd-btn alt"
                  style={{ minHeight: 46, fontSize: 15, padding: "8px 10px" }}
                  onClick={() => {
                    enablePreviewMode("farmer", "en");
                    router.push("/home?preview=sample&lang=en");
                  }}
                >
                  Farmer (EN)
                </button>
                <button
                  type="button"
                  className="kd-btn alt"
                  style={{ minHeight: 46, fontSize: 15, padding: "8px 10px" }}
                  onClick={() => {
                    enablePreviewMode("farmer", "mr");
                    router.push("/home?preview=sample&lang=mr");
                  }}
                >
                  शेतकरी (मराठी)
                </button>
                <button
                  type="button"
                  className="kd-btn alt"
                  style={{ minHeight: 46, fontSize: 15, padding: "8px 10px" }}
                  onClick={() => {
                    enablePreviewMode("farmer", "hi");
                    router.push("/home?preview=sample&lang=hi");
                  }}
                >
                  किसान (हिंदी)
                </button>
              </div>
              <p className="kd-p" style={{ fontSize: 14, marginTop: 6, marginBottom: 0 }}>
                Opens isolated sample records so you can explore every screen
                without creating a live account.
              </p>
            </section>
          </form>
        ) : (
          <form onSubmit={(e) => void handleOrgSignIn(e)} noValidate>
            <label className="kd-label" htmlFor="org-email">
              Email
            </label>
            <div className="kd-input-wrap">
              <input
                id="org-email"
                type="email"
                autoComplete="email"
                className="kd-input"
                placeholder="team@example.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <span className="kd-input-icon">
                <MailIcon />
              </span>
            </div>

            <label className="kd-label" htmlFor="org-password">
              Password
            </label>
            <div className="kd-input-wrap">
              <input
                id="org-password"
                type={showPw ? "text" : "password"}
                autoComplete="current-password"
                className="kd-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="kd-input-btn"
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((v) => !v)}
              >
                {showPw ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>

            {errorMsg && (
              <div className="kd-error-box" role="alert">
                {errorMsg}
              </div>
            )}

            <button type="submit" className="kd-btn" disabled={busy}>
              <ArrowRightIcon />
              <span>{busy ? "Signing in…" : "Sign in"}</span>
            </button>

            <section className="kd-section" style={{ marginTop: 22, paddingTop: 18 }}>
              <span className="kd-eyebrow" style={{ marginBottom: 8 }}>
                Preview UI · Demo logins
              </span>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 10,
                }}
              >
                <button
                  type="button"
                  className="kd-btn alt"
                  style={{ minHeight: 46, fontSize: 15, margin: "6px 0" }}
                  onClick={() => {
                    enablePreviewMode("fpo", "en");
                    router.push("/org?preview=sample&lang=en");
                  }}
                >
                  Valley FPO (demo)
                </button>
                <button
                  type="button"
                  className="kd-btn alt"
                  style={{ minHeight: 46, fontSize: 15, margin: "6px 0" }}
                  onClick={() => {
                    enablePreviewMode("buyer", "en");
                    router.push("/org?preview=sample&kind=buyer&lang=en");
                  }}
                >
                  Orchard Foods (buyer)
                </button>
              </div>
              <p className="kd-p" style={{ fontSize: 14, marginTop: 6, marginBottom: 0 }}>
                Opens isolated sample records. Live sign-in connects to the
                Kisan Drishti platform API.
              </p>
            </section>
          </form>
        )}
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading…</div>}>
      <SignInInner />
    </Suspense>
  );
}

