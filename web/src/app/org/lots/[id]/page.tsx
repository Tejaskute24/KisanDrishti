"use client";

import { useParams, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { TriangleAlertIcon } from "@/components/Icons";
import { OrgShell } from "@/components/OrgShell";
import { LotStatusBadge } from "@/components/StatusBadge";
import { TimelineBar } from "@/components/TimelineBar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  SAMPLE_ORG_BUYER,
  SAMPLE_ORG_FPO,
  SAMPLE_ORG_LOT_DETAIL,
  SAMPLE_TODAY,
} from "@/lib/demo-fixtures";
import { cropLabel, districtLabel } from "@/lib/districts";
import {
  formatDayMonth,
  formatLongDate,
  formatShortDate,
  harvestProgressPercent,
  t,
  todayInKolkata,
} from "@/lib/i18n";
import type { OrgLotDetail, OrgMe } from "@/lib/types";

export default function OrgLotComparePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { ready, role, lang, previewMode } = useAuth();
  const d = t(lang);
  const today = previewMode ? SAMPLE_TODAY : todayInKolkata();

  const [org, setOrg] = useState<OrgMe | null>(null);
  const [lot, setLot] = useState<OrgLotDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      setOrg(role === "buyer" ? SAMPLE_ORG_BUYER : SAMPLE_ORG_FPO);
      setLot(SAMPLE_ORG_LOT_DETAIL);
      setLoading(false);
      return;
    }
    Promise.all([api.getOrgMe(), api.getOrgLotDetail(id)])
      .then(([o, l]) => {
        setOrg(o);
        setLot(l);
        setError(null);
      })
      .catch(() => setError(d.errorGeneric))
      .finally(() => setLoading(false));
  }, [ready, role, previewMode, id, router, d.errorGeneric]);

  const code = lot?.code ?? lot?.id.slice(0, 8).toUpperCase() ?? id;
  const snapHarvest = lot?.declaration.harvest;
  const liveHarvest = lot?.live.harvest ?? lot?.harvest;
  const snapWin = snapHarvest?.windows?.[0];

  return (
    <OrgShell org={org} active="lots">
      <span className="kd-eyebrow">
        {d.sharedLots}　 /　 {code}
      </span>
      <h1 className="kd-h1">
        {lot
          ? `${cropLabel(lot.crop, lang)} · ${lot.quantity_kg} kg`
          : "Lot details"}
      </h1>
      {lot && (
        <p className="kd-p">
          {districtLabel(lot.district, lang)}　 /　 Shared on{" "}
          {formatLongDate(lot.granted_at, lang)}
        </p>
      )}

      {error && (
        <div className="kd-error-box" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <span className="kd-spinner" />
      ) : lot ? (
        <>
          {lot.changed_since_shared && (
            <div className="kd-panel gold kd-flex" role="alert">
              <TriangleAlertIcon size={20} />
              <b>
                The rules changed after this spray. The previous harvest date no
                longer applies.
              </b>
            </div>
          )}

          <div className="kd-two-col">
            <section className="kd-panel" style={{ margin: 0 }}>
              <span className="kd-eyebrow">{d.whenShared}</span>
              <h2 className="kd-h2">
                {snapHarvest?.status === "dated" && snapHarvest.ready_after
                  ? `${d.readyAfter} ${formatDayMonth(snapHarvest.ready_after, lang)}`
                  : snapHarvest?.status === "no_sprays"
                  ? d.noSpraysRecorded
                  : d.cannotGiveDate}
              </h2>
              <div style={{ margin: "10px 0" }}>
                <LotStatusBadge
                  badge={
                    snapHarvest?.status === "dated"
                      ? "waiting"
                      : snapHarvest?.status === "no_sprays"
                      ? "no_sprays"
                      : "cannot_verify"
                  }
                  lang={lang}
                />
              </div>
              {snapWin && (
                <TimelineBar
                  percent={harvestProgressPercent(
                    snapWin.sprayed_on,
                    snapWin.ends_on,
                    today
                  )}
                  leftLabel={formatShortDate(snapWin.sprayed_on, lang)}
                  rightLabel={formatShortDate(
                    snapHarvest?.ready_after ?? snapWin.ends_on,
                    lang
                  )}
                />
              )}
            </section>

            <section className="kd-panel" style={{ margin: 0 }}>
              <span className="kd-eyebrow">
                {d.now}　 /　 {formatShortDate(today, lang)}
              </span>
              <h2 className="kd-h2">
                {liveHarvest?.status === "dated" && liveHarvest.ready_after
                  ? `${d.readyAfter} ${formatDayMonth(liveHarvest.ready_after, lang)}`
                  : liveHarvest?.status === "no_sprays"
                  ? d.noSpraysRecorded
                  : d.cannotGiveDate}
              </h2>
              <div style={{ margin: "10px 0" }}>
                <LotStatusBadge badge={lot.badge} lang={lang} />
              </div>
              {liveHarvest?.reason === "since_banned" && (
                <p className="kd-p" style={{ marginBottom: 0 }}>
                  A product in this record has since been banned.
                </p>
              )}
            </section>
          </div>

          <section className="kd-panel">
            <h2 className="kd-h2" style={{ marginTop: 0 }}>
              {d.sprayEntries}
            </h2>
            {lot.declaration.entries.length === 0 ? (
              <p className="kd-p" style={{ marginBottom: 0 }}>
                {d.noSpraysRecorded}
              </p>
            ) : (
              <div className="kd-table-wrap">
                <table className="kd-table">
                  <thead>
                    <tr>
                      <th>{d.date}</th>
                      <th>{d.product}</th>
                      <th>{d.crop}</th>
                      <th>{d.currentStatus}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lot.declaration.entries.map((entry) => (
                      <tr key={entry.id}>
                        <td>{formatLongDate(entry.sprayed_on, lang)}</td>
                        <td>
                          {[entry.ingredient, entry.formulation]
                            .filter(Boolean)
                            .join(" · ")}
                        </td>
                        <td>{cropLabel(lot.crop, lang)}</td>
                        <td>
                          <LotStatusBadge
                            badge={
                              entry.status === "banned" || entry.status === "restricted"
                                ? "flagged"
                                : entry.status === "registered"
                                ? "clear"
                                : "cannot_verify"
                            }
                            lang={lang}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </OrgShell>
  );
}

