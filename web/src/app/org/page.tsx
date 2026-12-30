"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useState } from "react";
import {
  CalendarCheckIcon,
  CircleHelpIcon,
  PackageIcon,
  TriangleAlertIcon,
} from "@/components/Icons";
import { OrgShell } from "@/components/OrgShell";
import { LotStatusBadge } from "@/components/StatusBadge";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  SAMPLE_ORG_BUYER,
  SAMPLE_ORG_FPO,
  SAMPLE_ORG_LOTS,
  SAMPLE_ORG_SUMMARY,
  SAMPLE_TODAY,
} from "@/lib/demo-fixtures";
import { cropLabel, districtLabel } from "@/lib/districts";
import { formatDayMonth, t, todayInKolkata } from "@/lib/i18n";
import type { OrgLotItem, OrgMe, OrgSummary } from "@/lib/types";

function OrgOverviewInner() {
  const { ready, role, lang, previewMode } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const d = t(lang);

  const [org, setOrg] = useState<OrgMe | null>(null);
  const [summary, setSummary] = useState<OrgSummary | null>(null);
  const [lots, setLots] = useState<OrgLotItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const today = previewMode ? SAMPLE_TODAY : todayInKolkata();

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=org");
      return;
    }
    if (role === "farmer" && !previewMode) {
      router.replace("/home");
      return;
    }
    if (previewMode) {
      const kindParam = params.get("kind");
      setOrg(kindParam === "buyer" || role === "buyer" ? SAMPLE_ORG_BUYER : SAMPLE_ORG_FPO);
      setSummary(SAMPLE_ORG_SUMMARY);
      setLots(SAMPLE_ORG_LOTS);
      setLoading(false);
      return;
    }
    Promise.all([api.getOrgMe(), api.getOrgSummary(), api.getOrgLots()])
      .then(([o, s, l]) => {
        setOrg(o);
        setSummary(s);
        setLots(l);
        setError(null);
      })
      .catch(() => setError(d.errorGeneric))
      .finally(() => setLoading(false));
  }, [ready, role, previewMode, params, router, d.errorGeneric]);

  return (
    <OrgShell org={org} active="overview">
      <span className="kd-eyebrow">
        {previewMode ? "Sample records" : "Live records"}　 /　{" "}
        {formatDayMonth(today, lang)}
      </span>
      <h1 className="kd-h1">{d.overview}</h1>

      {error && (
        <div className="kd-error-box" role="alert">
          {error}
        </div>
      )}

      <div className="kd-kpi-strip" aria-busy={loading}>
        <div className="kd-kpi-cell">
          <PackageIcon />
          <div className="kd-kpi-num">{summary?.lots ?? "—"}</div>
          <b>{d.sharedLots}</b>
        </div>
        <div className="kd-kpi-cell">
          <CalendarCheckIcon />
          <div className="kd-kpi-num">{summary?.ready_this_week ?? "—"}</div>
          <b>{d.readyThisWeek}</b>
        </div>
        <div className="kd-kpi-cell">
          <TriangleAlertIcon />
          <div className="kd-kpi-num">{summary?.flagged ?? "—"}</div>
          <b>{d.flagged}</b>
        </div>
        <div className="kd-kpi-cell">
          <CircleHelpIcon />
          <div className="kd-kpi-num">{summary?.cannot_verify ?? "—"}</div>
          <b>{d.cannotVerify}</b>
        </div>
      </div>

      <section className="kd-panel">
        <div className="kd-row">
          <h2 className="kd-h2" style={{ margin: 0 }}>
            {d.sharedLots}
          </h2>
          <Link
            href="/org/lots"
            style={{ fontWeight: 700, textDecoration: "none" }}
          >
            {d.viewAll}
          </Link>
        </div>

        {loading ? (
          <div style={{ padding: "24px 0" }}>
            <span className="kd-spinner" />
          </div>
        ) : lots.length === 0 ? (
          <p className="kd-p" style={{ marginTop: 16 }}>
            No lots have been shared with your organisation yet.
          </p>
        ) : (
          <div className="kd-table-wrap">
            <table className="kd-table">
              <thead>
                <tr>
                  <th>{d.lotId}</th>
                  <th>{d.crop}</th>
                  <th>{d.district}</th>
                  <th>{d.weight}</th>
                  <th>{d.status}</th>
                </tr>
              </thead>
              <tbody>
                {lots.slice(0, 10).map((lot) => {
                  const code = lot.code ?? lot.id.slice(0, 8).toUpperCase();
                  return (
                    <tr
                      key={lot.id}
                      className="clickable"
                      tabIndex={0}
                      onClick={() => router.push(`/org/lots/${lot.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          router.push(`/org/lots/${lot.id}`);
                        }
                      }}
                    >
                      <td>{code}</td>
                      <td>{cropLabel(lot.crop, lang)}</td>
                      <td>{districtLabel(lot.district, lang)}</td>
                      <td>{lot.quantity_kg} kg</td>
                      <td>
                        <LotStatusBadge badge={lot.badge} lang={lang} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="kd-p">{d.safetyDisclaimer}</p>
    </OrgShell>
  );
}

export default function OrgOverviewPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading…</div>}>
      <OrgOverviewInner />
    </Suspense>
  );
}

