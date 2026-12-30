"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { BookOpenIcon, ClockIcon, PlusIcon } from "@/components/Icons";
import { TimelineBar } from "@/components/TimelineBar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_FIELDS, SAMPLE_TODAY } from "@/lib/demo-fixtures";
import { cropLabel, districtLabel } from "@/lib/districts";
import {
  formatDayMonth,
  formatShortDate,
  harvestProgressPercent,
  t,
  todayInKolkata,
} from "@/lib/i18n";
import type { FieldItem } from "@/lib/types";

export default function FieldsPage() {
  const { ready, role, lang, district, previewMode } = useAuth();
  const router = useRouter();
  const d = t(lang);
  const [fields, setFields] = useState<FieldItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const today = previewMode ? SAMPLE_TODAY : todayInKolkata();

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=farmer");
      return;
    }
    if (previewMode) {
      setFields(SAMPLE_FIELDS);
      setLoading(false);
      return;
    }
    api
      .getFields()
      .then(async (list) => {
        const enriched = await Promise.all(
          list.map(async (f) => {
            if (!f.season) return f;
            try {
              const log = await api.getSprayLog(f.season.id);
              return { ...f, harvest: log.harvest, spray_count: log.entries.length };
            } catch {
              return f;
            }
          })
        );
        setFields(enriched);
        setError(null);
      })
      .catch(() => setError(d.errorGeneric))
      .finally(() => setLoading(false));
  }, [ready, role, previewMode, router, d.errorGeneric]);

  const totalAcres = fields.reduce((acc, f) => acc + (f.area_acres || 0), 0);
  const firstSeasonField = fields.find((f) => f.season);

  return (
    <FarmerShell active="fields">
      <span className="kd-eyebrow">
        {districtLabel(district, lang)}　 /　 {totalAcres}{" "}
        {totalAcres === 1 ? "acre" : "acres"}
      </span>
      <h1 className="kd-h1">{d.myFields}</h1>

      {error && (
        <div className="kd-error-box" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="kd-section" aria-busy="true">
          <span className="kd-spinner" />
        </div>
      ) : fields.length === 0 ? (
        <section className="kd-section">
          <p className="kd-p">{d.noFieldsYet}</p>
        </section>
      ) : (
        fields.map((f) => {
          const h = f.harvest;
          const activeWin = h?.windows?.[0];
          const isDated = h?.status === "dated" && h.ready_after;
          return (
            <Link
              key={f.id}
              href={`/fields/${f.id}`}
              className="kd-section"
              style={{ display: "block", textDecoration: "none" }}
            >
              <div className="kd-row">
                <span className="kd-eyebrow">
                  {f.name} · {f.area_acres}{" "}
                  {f.area_acres === 1 ? "acre" : "acres"}
                </span>
                {isDated && (
                  <em className="kd-badge gold">
                    <ClockIcon size={16} />
                    {d.waiting}
                  </em>
                )}
              </div>
              <h2 className="kd-h2">
                {f.season ? cropLabel(f.season.crop, lang) : f.name}
              </h2>
              {isDated && activeWin ? (
                <>
                  <b>
                    {d.readyAfter} {formatDayMonth(h.ready_after, lang)}
                  </b>
                  <TimelineBar
                    percent={harvestProgressPercent(
                      activeWin.sprayed_on,
                      activeWin.ends_on,
                      today
                    )}
                    leftLabel={formatShortDate(activeWin.sprayed_on, lang)}
                    rightLabel={formatShortDate(h.ready_after, lang)}
                  />
                </>
              ) : (
                <p className="kd-p" style={{ marginBottom: 0 }}>
                  {d.noSpraysRecorded}
                </p>
              )}
            </Link>
          );
        })
      )}

      <div style={{ marginTop: 18 }}>
        <Link href="/fields/new" className="kd-btn">
          <PlusIcon />
          {d.addField}
        </Link>
        {firstSeasonField && (
          <Link href={`/fields/${firstSeasonField.id}/log`} className="kd-btn alt">
            <BookOpenIcon />
            {d.sprayLog}
          </Link>
        )}
      </div>
    </FarmerShell>
  );
}

