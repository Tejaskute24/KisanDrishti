"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { ArrowRightIcon, BellOffIcon, MapPinIcon } from "@/components/Icons";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_NOTICES } from "@/lib/demo-fixtures";
import { districtLabel } from "@/lib/districts";
import { formatLongDate, formatShortDate, t } from "@/lib/i18n";
import type { AlertItem, NoticeItem } from "@/lib/types";

const AFTER_SPRAY = {
  mr: (d: string) => `तुम्ही ${d} ला फवारणी केली आहे.`,
  hi: (d: string) => `आपने ${d} को छिड़काव किया था.`,
  en: (d: string) => `You sprayed on ${d}.`,
};

function AlertsInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { ready, role, lang, district, previewMode } = useAuth();
  const d = t(lang);

  const [tab, setTab] = useState<"district" | "sprays">(
    params.get("tab") === "sprays" ? "sprays" : "district"
  );
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=farmer");
      return;
    }
    if (previewMode) {
      setAlerts([]);
      setNotices(SAMPLE_NOTICES);
      setLoading(false);
      return;
    }
    api
      .getAlerts()
      .then((res) => {
        setAlerts(res.alerts);
        setNotices(res.notices);
        setError(null);
      })
      .catch(() => setError(d.errorGeneric))
      .finally(() => setLoading(false));
  }, [ready, role, previewMode, router, d.errorGeneric]);

  return (
    <FarmerShell active="home">
      <h1 className="kd-h1">{d.alerts}</h1>

      <div className="kd-tabs" role="tablist" aria-label="Alert type">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "district"}
          className={`kd-tab${tab === "district" ? " selected" : ""}`}
          onClick={() => setTab("district")}
        >
          {d.districtTab}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "sprays"}
          className={`kd-tab${tab === "sprays" ? " selected" : ""}`}
          onClick={() => setTab("sprays")}
        >
          {d.mySpraysTab}
        </button>
      </div>

      {error && (
        <div className="kd-error-box" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="kd-section" aria-busy="true">
          <span className="kd-spinner" />
        </div>
      ) : tab === "district" ? (
        alerts.length === 0 ? (
          <section className="kd-section">
            <div style={{ marginBottom: 8 }}>
              <BellOffIcon />
            </div>
            <h2 className="kd-h2">{d.noCurrentBulletins}</h2>
            <p className="kd-p">
              New IMD and MPKV bulletins for {districtLabel(district, lang)} will appear
              here. {d.englishOnlyNote}
            </p>
            <Link href="/settings" className="kd-btn alt">
              <MapPinIcon size={20} />
              {d.changeDistrict}
            </Link>
          </section>
        ) : (
          alerts.map((a, i) => (
            <section key={`${a.issued_on}-${i}`} className="kd-section">
              <span className="kd-eyebrow">
                {a.source} · {formatShortDate(a.issued_on, lang)}
                {a.is_sample ? " · SAMPLE" : ""}
              </span>
              <h2 className="kd-h2">{a.pest || a.crop || a.kind}</h2>
              {a.after_spray && (
                <p className="kd-p" style={{ color: "#774500" }}>
                  <strong>{AFTER_SPRAY[lang](formatShortDate(a.after_spray, lang))}</strong>
                </p>
              )}
              <p className="kd-p">{a.body}</p>
              {a.url && (
                <a
                  href={a.url}
                  target="_blank"
                  rel="noreferrer"
                  className="kd-btn alt"
                >
                  Open official bulletin →
                </a>
              )}
            </section>
          ))
        )
      ) : notices.length === 0 ? (
        <section className="kd-section">
          <h2 className="kd-h2">No spray notices</h2>
          <p className="kd-p">
            If a rule changes for any spray you recorded, we will notify you
            here.
          </p>
        </section>
      ) : (
        notices.map((n, idx) => (
          <section
            key={`${n.spray_id}-${idx}`}
            className="kd-section kd-surface-box gold"
          >
            <span className="kd-eyebrow" style={{ color: "#774500" }}>
              {previewMode ? "Sample notice" : "Spray notice"} ·{" "}
              {formatShortDate(n.created_at, lang)}
            </span>
            <h2 className="kd-h2" style={{ color: "#774500" }}>
              {n.kind === "since_banned"
                ? "Product banned after spray"
                : "Your spray changed"}
            </h2>
            <p className="kd-p" style={{ color: "#774500" }}>
              The label{n.product ? ` for ${n.product}` : ""} changed after your{" "}
              {n.sprayed_on ? `${formatLongDate(n.sprayed_on, lang)} ` : ""}
              entry. Check the new details before harvest.
            </p>
            <Link
              href={
                n.field_id
                  ? `/fields/${n.field_id}/harvest?state=since_banned`
                  : "/fields"
              }
              className="kd-btn alt"
              style={{ color: "#774500", borderColor: "#c8a35a" }}
            >
              <ArrowRightIcon size={18} />
              Review {n.field_name ?? "field"}
            </Link>
          </section>
        ))
      )}
    </FarmerShell>
  );
}

export default function AlertsPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading…</div>}>
      <AlertsInner />
    </Suspense>
  );
}

