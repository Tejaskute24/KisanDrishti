"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useCallback, useEffect, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { BookOpenIcon, PhoneIcon, RefreshCwIcon } from "@/components/Icons";
import { TimelineBar } from "@/components/TimelineBar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_FIELDS, SAMPLE_TODAY } from "@/lib/demo-fixtures";
import { cropLabel } from "@/lib/districts";
import {
  daysBetween,
  formatDayMonth,
  formatShortDate,
  harvestProgressPercent,
  t,
  todayInKolkata,
} from "@/lib/i18n";
import type { FieldItem, HarvestResult } from "@/lib/types";

function HarvestInner() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { ready, role, lang, previewMode } = useAuth();
  const d = t(lang);
  const today = previewMode ? SAMPLE_TODAY : todayInKolkata();

  const [field, setField] = useState<FieldItem | null>(null);
  const [harvest, setHarvest] = useState<HarvestResult | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    const stateOverride = params.get("state");
    if (previewMode) {
      const f = SAMPLE_FIELDS.find((x) => x.id === id) ?? SAMPLE_FIELDS[0];
      setField(f);
      if (stateOverride === "unknown_wait") {
        setHarvest({
          status: "unknown",
          ready_after: null,
          reason: "unknown_wait",
          windows: [],
        });
      } else if (stateOverride === "not_registered") {
        setHarvest({
          status: "unknown",
          ready_after: null,
          reason: "not_registered",
          windows: [],
        });
      } else if (stateOverride === "since_banned") {
        setHarvest({
          status: "unknown",
          ready_after: null,
          reason: "since_banned",
          windows: [
            {
              spray_id: "b1",
              ingredient: "Sample B",
              sprayed_on: "2026-12-24",
              wait_days: null,
              ends_on: null,
            },
          ],
        });
      } else if (stateOverride === "recheck_unavailable") {
        setHarvest({
          status: "unknown",
          ready_after: null,
          reason: "recheck_unavailable",
          windows: [],
        });
      } else {
        setHarvest(f.harvest ?? null);
      }
      setLoading(false);
      return;
    }

    api
      .getFields()
      .then((list) => {
        const found = list.find((x) => x.id === id) ?? null;
        setField(found);
        if (found?.season) {
          return api.getSprayLog(found.season.id).then((res) => {
            setHarvest(res.harvest);
          });
        }
        setHarvest({ status: "no_sprays", ready_after: null, reason: null, windows: [] });
      })
      .catch(() => {
        setHarvest({
          status: "unknown",
          ready_after: null,
          reason: "recheck_unavailable",
          windows: [],
        });
      })
      .finally(() => setLoading(false));
  }, [id, params, previewMode]);

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=farmer");
      return;
    }
    load();
  }, [ready, role, previewMode, router, load]);

  const fieldTitle = field?.name ?? "North field";
  const cropTitle = field?.season ? cropLabel(field.season.crop, lang) : "Onion";

  const remaining =
    harvest?.status === "dated" && harvest.ready_after
      ? Math.max(0, daysBetween(today, harvest.ready_after))
      : 0;

  return (
    <FarmerShell active="fields">
      {harvest?.status === "dated" && harvest.ready_after && (
        <span className="kd-eyebrow">
          {fieldTitle}　 /　 {cropTitle}
        </span>
      )}
      <h1 className="kd-h1">{d.harvestReadiness}</h1>

      {loading ? (
        <div className="kd-section" aria-busy="true">
          <span className="kd-spinner" />
        </div>
      ) : harvest?.status === "dated" && harvest.ready_after ? (
        <>
          <section className="kd-section kd-surface-box dark">
            <span className="kd-eyebrow">
              {remaining} days left　 /　 {formatShortDate(today, lang)}
            </span>
            <h1 className="kd-h1" style={{ marginTop: 10 }}>
              {d.readyAfter} {formatDayMonth(harvest.ready_after, lang)}
            </h1>
            <p className="kd-p" style={{ marginBottom: 0 }}>
              Based on sprays recorded in this app.
            </p>
          </section>

          {harvest.windows.map((w) => (
            <section key={w.spray_id} className="kd-section">
              <h2 className="kd-h2">
                {[w.ingredient, w.formulation].filter(Boolean).join(" · ")}
              </h2>
              <TimelineBar
                percent={harvestProgressPercent(w.sprayed_on, w.ends_on, today)}
                leftLabel={formatShortDate(w.sprayed_on, lang)}
                rightLabel={formatShortDate(w.ends_on, lang)}
              />
              <div className="kd-rule-row">
                <span>{d.waitingPeriod}</span>
                <b>
                  {w.wait_days === null ? d.waitingUnknown : `${w.wait_days} ${d.days}`}
                </b>
              </div>
            </section>
          ))}

          <Link href={`/fields/${id}/log`} className="kd-btn alt">
            <BookOpenIcon />
            {d.viewSprayLog}
          </Link>
        </>
      ) : harvest?.reason === "since_banned" || harvest?.reason === "label_changed" ? (
        <>
          <section className="kd-section kd-surface-box gold">
            <span className="kd-eyebrow" style={{ color: "#774500" }}>
              {fieldTitle}　 /　 {cropTitle}
            </span>
            <h2 className="kd-h2" style={{ color: "#774500", marginTop: 8 }}>
              {d.rulesChangedTitle}
            </h2>
            <p className="kd-p" style={{ color: "#774500", marginBottom: 0 }}>
              {harvest.reason === "since_banned"
                ? "A recorded product has since been banned. We cannot give a harvest date."
                : "The label changed after you sprayed. We cannot give a harvest date."}
            </p>
          </section>
          <section className="kd-section">
            <span className="kd-eyebrow">Latest spray</span>
            <h2 className="kd-h2">
              {harvest.windows[0]?.ingredient ?? "Spray record"}
            </h2>
            <Link href={`/fields/${id}/log`} className="kd-btn alt">
              <BookOpenIcon />
              {d.viewSprayLog}
            </Link>
          </section>
          <Link href="/help" className="kd-btn alt">
            <PhoneIcon />
            {d.askKvk}
          </Link>
        </>
      ) : harvest?.reason === "recheck_unavailable" ? (
        <>
          <section className="kd-section kd-surface-box gray">
            <span className="kd-eyebrow">
              {fieldTitle}　 /　 {cropTitle}
            </span>
            <h2 className="kd-h2" style={{ marginTop: 8 }}>
              {d.recheckUnavailableTitle}
            </h2>
            <p className="kd-p" style={{ marginBottom: 0 }}>
              {d.recheckUnavailableDesc}
            </p>
          </section>
          <section className="kd-section">
            <h2 className="kd-h2">Spray record</h2>
            <Link href={`/fields/${id}/log`} className="kd-btn alt">
              <BookOpenIcon />
              {d.viewSprayLog}
            </Link>
          </section>
          <button type="button" className="kd-btn" onClick={load}>
            <RefreshCwIcon />
            {d.tryAgain}
          </button>
        </>
      ) : harvest?.status === "no_sprays" ? (
        <section className="kd-section kd-surface-box gray">
          <h2 className="kd-h2" style={{ marginTop: 0 }}>
            {d.noSpraysRecorded}
          </h2>
          <p className="kd-p" style={{ marginBottom: 0 }}>
            Add a spray after checking a label to track waiting dates.
          </p>
        </section>
      ) : (
        <>
          <section className="kd-section kd-surface-box gray">
            <span className="kd-eyebrow">
              {fieldTitle}　 /　 {cropTitle}
            </span>
            <h2 className="kd-h2" style={{ marginTop: 8 }}>
              {d.cannotGiveDate}
            </h2>
            <p className="kd-p" style={{ marginBottom: 0 }}>
              {harvest?.reason === "not_registered"
                ? `This product is not registered for ${cropTitle.toLowerCase()}.`
                : `Waiting period is unknown for a spray in this season.`}
            </p>
          </section>
          <section className="kd-section">
            <h2 className="kd-h2">Spray record</h2>
            <Link href={`/fields/${id}/log`} className="kd-btn alt">
              <BookOpenIcon />
              {d.viewSprayLog}
            </Link>
          </section>
          <Link href="/help" className="kd-btn alt">
            <PhoneIcon />
            {d.askKvk}
          </Link>
        </>
      )}
    </FarmerShell>
  );
}

export default function HarvestPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading…</div>}>
      <HarvestInner />
    </Suspense>
  );
}

