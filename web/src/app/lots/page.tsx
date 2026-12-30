"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { PlusIcon } from "@/components/Icons";
import { LotStatusBadge } from "@/components/StatusBadge";
import { TimelineBar } from "@/components/TimelineBar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_LOTS, SAMPLE_TODAY } from "@/lib/demo-fixtures";
import { cropLabel } from "@/lib/districts";
import {
  formatShortDate,
  harvestProgressPercent,
  t,
  todayInKolkata,
} from "@/lib/i18n";
import type { LotBadge, LotItem } from "@/lib/types";

function deriveBadge(lot: LotItem, today: string): LotBadge {
  const h = lot.declaration.harvest;
  if (h.reason === "since_banned" || h.reason === "not_registered") return "flagged";
  if (h.status === "unknown") return "cannot_verify";
  if (h.status === "no_sprays") return "no_sprays";
  if (h.ready_after && h.ready_after > today) return "waiting";
  return "clear";
}

export default function LotsPage() {
  const { ready, role, lang, previewMode } = useAuth();
  const router = useRouter();
  const d = t(lang);
  const today = previewMode ? SAMPLE_TODAY : todayInKolkata();

  const [lots, setLots] = useState<LotItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=farmer");
      return;
    }
    if (previewMode) {
      setLots(SAMPLE_LOTS);
      setLoading(false);
      return;
    }
    api
      .getLots()
      .then((list) => {
        setLots(list);
        setError(null);
      })
      .catch(() => setError(d.errorGeneric))
      .finally(() => setLoading(false));
  }, [ready, role, previewMode, router, d.errorGeneric]);

  return (
    <FarmerShell active="lots">
      <span className="kd-eyebrow">Field records</span>
      <h1 className="kd-h1">{d.myLots}</h1>

      {error && (
        <div className="kd-error-box" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="kd-section" aria-busy="true">
          <span className="kd-spinner" />
        </div>
      ) : lots.length === 0 ? (
        <section className="kd-section">
          <p className="kd-p">No lots created yet. Create a private lot to share a dated spray record when you choose.</p>
        </section>
      ) : (
        lots.map((lot, idx) => {
          const badge = deriveBadge(lot, today);
          const win = lot.declaration.harvest.windows?.[0];
          const activeShare = lot.shares?.find((s) => !s.revoked_at);
          const label = lot.code ?? lot.id.slice(0, 8).toUpperCase();
          return (
            <Link
              key={lot.id}
              href={`/lots/${lot.id}`}
              className="kd-section"
              style={{
                display: "block",
                textDecoration: "none",
                ...(idx === 0 ? { borderTop: 0, paddingTop: 3 } : {}),
              }}
            >
              <div className="kd-row">
                <span className="kd-eyebrow">
                  {label}　 /　 {lot.quantity_kg} kg
                </span>
                {badge === "waiting" && <LotStatusBadge badge="waiting" lang={lang} />}
              </div>
              <h2 className="kd-h2">
                {lot.field_name ?? lot.declaration.field_name ?? "Field"} ·{" "}
                {cropLabel(lot.declaration.crop, lang)}
              </h2>
              {badge === "waiting" && win ? (
                <TimelineBar
                  percent={harvestProgressPercent(win.sprayed_on, win.ends_on, today)}
                  leftLabel={formatShortDate(win.sprayed_on, lang)}
                  rightLabel={formatShortDate(lot.declaration.harvest.ready_after, lang)}
                />
              ) : (
                <div style={{ margin: "6px 0 10px" }}>
                  <LotStatusBadge badge={badge} lang={lang} />
                </div>
              )}
              <div className="kd-rule-row" style={{ minHeight: 36, paddingTop: 6, paddingBottom: 0, borderBottom: 0 }}>
                <span>{activeShare ? d.sharedWith : "Sharing"}</span>
                <b>{activeShare ? activeShare.org_name : d.privateLabel}</b>
              </div>
            </Link>
          );
        })
      )}

      <Link href="/lots/new" className="kd-btn" style={{ marginTop: 18 }}>
        <PlusIcon />
        {d.createLot}
      </Link>
    </FarmerShell>
  );
}

