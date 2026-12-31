"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { ClockIcon, PlusIcon, Undo2Icon } from "@/components/Icons";
import { MistakeBadge } from "@/components/StatusBadge";
import { TimelineBar } from "@/components/TimelineBar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_FIELDS, SAMPLE_SPRAY_LOG, SAMPLE_TODAY } from "@/lib/demo-fixtures";
import { cropLabel } from "@/lib/districts";
import {
  formatDayMonth,
  formatLongDate,
  formatShortDate,
  harvestProgressPercent,
  t,
  todayInKolkata,
} from "@/lib/i18n";
import type { FieldItem, SprayLogEntry } from "@/lib/types";

function addDaysIso(iso: string, days: number): string {
  const [y, m, day] = iso.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

function SprayLogInner() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { ready, role, lang, previewMode } = useAuth();
  const d = t(lang);
  const today = previewMode ? SAMPLE_TODAY : todayInKolkata();

  const [field, setField] = useState<FieldItem | null>(null);
  const [entries, setEntries] = useState<SprayLogEntry[]>([]);
  const [confirmEntry, setConfirmEntry] = useState<SprayLogEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=farmer");
      return;
    }
    if (previewMode) {
      const f = SAMPLE_FIELDS.find((x) => x.id === id) ?? SAMPLE_FIELDS[0];
      setField(f);
      const corrected = params.get("corrected") === "1";
      const rows = SAMPLE_SPRAY_LOG.map((e, i) =>
        corrected && i === 1 ? { ...e, corrected_at: "2026-12-29T06:00:00Z" } : e
      );
      setEntries(rows);
      if (params.get("mistake") === "1") {
        setConfirmEntry(rows[0]);
      }
      return;
    }
    api
      .getFields()
      .then((list) => {
        const found = list.find((x) => x.id === id) ?? null;
        setField(found);
        if (found?.season) {
          return api.getSprayLog(found.season.id).then((res) => {
            setEntries(res.entries);
          });
        }
      })
      .then(() => setLoaded(true))
      .catch(() => setErrorMsg(d.errorGeneric));
  }, [ready, role, previewMode, id, params, router, d.errorGeneric]);

  const handleMarkMistake = async () => {
    if (!confirmEntry) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      if (!previewMode) {
        await api.correctSpray(confirmEntry.id);
      }
      setEntries((prev) =>
        prev.map((e) =>
          e.id === confirmEntry.id
            ? { ...e, corrected_at: new Date().toISOString() }
            : e
        )
      );
      setConfirmEntry(null);
    } catch {
      setErrorMsg(d.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  if (confirmEntry) {
    return (
      <FarmerShell active="fields">
        <span className="kd-eyebrow">
          {field?.name ?? "Field"}　 /　{" "}
          {field?.season ? cropLabel(field.season.crop, lang) : ""}
        </span>
        <h1 className="kd-h1">{d.markMistake}</h1>
        <section className="kd-section" style={{ borderTop: 0, paddingTop: 3 }}>
          <span className="kd-eyebrow">
            {formatLongDate(confirmEntry.sprayed_on, lang)}
          </span>
          <h2 className="kd-h2">
            {[confirmEntry.ingredient, confirmEntry.formulation]
              .filter(Boolean)
              .join(" · ")}
          </h2>
          <p className="kd-p">
            This entry will stay visible with a line through it. It will no
            longer count towards your harvest date.
          </p>
        </section>

        {errorMsg && (
          <div className="kd-error-box" role="alert">
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          className="kd-btn"
          disabled={busy}
          onClick={() => void handleMarkMistake()}
        >
          <Undo2Icon />
          {busy ? "Updating…" : d.markMistake}
        </button>
        <button
          type="button"
          className="kd-btn alt"
          onClick={() => setConfirmEntry(null)}
        >
          {d.keepEntry}
        </button>
      </FarmerShell>
    );
  }

  const hasCorrected = entries.some((e) => e.corrected_at);

  return (
    <FarmerShell active="fields">
      <span className="kd-eyebrow">
        {field?.name ?? "Field"}　 /　{" "}
        {field?.season ? cropLabel(field.season.crop, lang) : ""}
      </span>
      <h1 className="kd-h1">{hasCorrected ? "Corrected log" : d.sprayLog}</h1>

      {errorMsg && (
        <div className="kd-error-box" role="alert">
          {errorMsg}
        </div>
      )}

      {!loaded && !previewMode && !errorMsg ? (
        <p className="kd-p" role="status">…</p>
      ) : entries.length === 0 ? (
        <section className="kd-section">
          <p className="kd-p">{d.noSpraysRecorded}</p>
        </section>
      ) : (
        entries.map((entry, idx) => {
          const isMistake = Boolean(entry.corrected_at);
          const endsOn =
            !isMistake && entry.status === "registered" && entry.wait_days !== null
              ? addDaysIso(entry.sprayed_on, entry.wait_days)
              : null;
          const title = [entry.ingredient ?? "Unknown product", entry.formulation]
            .filter(Boolean)
            .join(" · ");
          return (
            <section
              key={entry.id}
              className="kd-section"
              style={idx === 0 ? { borderTop: 0, paddingTop: 3 } : undefined}
            >
              <span className="kd-eyebrow">
                {formatLongDate(entry.sprayed_on, lang)}
              </span>
              <h2
                className="kd-h2"
                style={
                  isMistake ? { textDecoration: "line-through", opacity: 0.7 } : undefined
                }
              >
                {title}
              </h2>
              {isMistake ? (
                <div style={{ marginTop: 8 }}>
                  <MistakeBadge lang={lang} />
                </div>
              ) : (
                <>
                  {idx === 0 && endsOn ? (
                    <>
                      <p className="kd-p" style={{ marginBottom: 8 }}>
                        {field?.season ? cropLabel(field.season.crop, lang) : ""}
                        {entry.pest ? ` · ${entry.pest}` : ""}
                      </p>
                      <em className="kd-badge gold">
                        <ClockIcon size={16} />
                        {d.waiting}
                      </em>
                      <TimelineBar
                        percent={harvestProgressPercent(
                          entry.sprayed_on,
                          endsOn,
                          today
                        )}
                        leftLabel={formatShortDate(entry.sprayed_on, lang)}
                        rightLabel={formatShortDate(endsOn, lang)}
                      />
                      <button
                        type="button"
                        className="kd-btn alt"
                        style={{ marginTop: 14 }}
                        onClick={() => setConfirmEntry(entry)}
                      >
                        <Undo2Icon size={18} />
                        {d.markMistake}
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="kd-p">
                        {endsOn
                          ? `Waiting until ${formatDayMonth(endsOn, lang)}`
                          : d.waitingUnknown}
                      </p>
                      <button
                        type="button"
                        className="kd-btn alt"
                        onClick={() => setConfirmEntry(entry)}
                      >
                        <Undo2Icon size={18} />
                        {d.markMistake}
                      </button>
                    </>
                  )}
                </>
              )}
            </section>
          );
        })
      )}

      <Link href="/ask" className="kd-btn">
        <PlusIcon />
        {d.logSpray}
      </Link>
    </FarmerShell>
  );
}

export default function SprayLogPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading…</div>}>
      <SprayLogInner />
    </Suspense>
  );
}

