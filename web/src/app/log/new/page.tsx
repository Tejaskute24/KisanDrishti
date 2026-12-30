"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useRef, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { CalendarIcon, CheckIcon, ChevronDownIcon } from "@/components/Icons";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_FIELDS, SAMPLE_TODAY } from "@/lib/demo-fixtures";
import { cropLabel } from "@/lib/districts";
import { t, todayInKolkata } from "@/lib/i18n";
import type { FieldItem } from "@/lib/types";

function makeClientKey(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function LogSprayInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { ready, role, lang, previewMode } = useAuth();
  const d = t(lang);

  const today = previewMode ? SAMPLE_TODAY : todayInKolkata();
  const [fields, setFields] = useState<FieldItem[]>([]);
  const [seasonId, setSeasonId] = useState(params.get("season_id") ?? "");
  const [productName] = useState(params.get("product") ?? "Sample A · EC");
  const [verdictId] = useState(params.get("verdict_id") ?? "");
  const [sprayedOn, setSprayedOn] = useState(
    previewMode ? "2026-12-24" : today
  );
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Stable client_key per logical submission across retries
  const clientKeyRef = useRef<string>(makeClientKey());

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=farmer");
      return;
    }
    if (previewMode) {
      setFields(SAMPLE_FIELDS);
      if (!seasonId) setSeasonId(SAMPLE_FIELDS[0].season?.id ?? "");
      return;
    }
    api
      .getFields()
      .then((list) => {
        setFields(list);
        if (!seasonId) {
          const withSeason = list.find((f) => f.season);
          if (withSeason?.season) setSeasonId(withSeason.season.id);
        }
      })
      .catch(() => setErrorMsg(d.errorGeneric));
  }, [ready, role, previewMode, router, seasonId, d.errorGeneric]);

  const activeField = fields.find((f) => f.season?.id === seasonId) ?? fields[0];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!sprayedOn) {
      setErrorMsg("Choose a spray date.");
      return;
    }
    if (sprayedOn > today) {
      setErrorMsg("Spray date cannot be in the future.");
      return;
    }
    if (!previewMode && (!seasonId || !verdictId)) {
      setErrorMsg(
        "Check a product first so we can attach the verified label record to this spray."
      );
      return;
    }
    setBusy(true);
    try {
      if (!previewMode) {
        await api.logSpray({
          season_id: seasonId,
          verdict_id: verdictId,
          sprayed_on: sprayedOn,
          client_key: clientKeyRef.current,
        });
      }
      // Release key only after confirmed success
      clientKeyRef.current = makeClientKey();
      router.push(`/fields/${activeField?.id ?? "sample-field-north"}/log`);
    } catch {
      setErrorMsg(d.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  return (
    <FarmerShell active="fields">
      <span className="kd-eyebrow">
        {activeField?.name ?? "Field"}　 /　{" "}
        {activeField?.season ? cropLabel(activeField.season.crop, lang) : "Crop"}
      </span>
      <h1 className="kd-h1">{d.logSpray}</h1>

      <form onSubmit={(e) => void handleSave(e)}>
        <label className="kd-label" htmlFor="log-field">
          {d.field}
        </label>
        <div className="kd-input-wrap">
          <select
            id="log-field"
            className="kd-select"
            value={seasonId}
            onChange={(e) => setSeasonId(e.target.value)}
          >
            {fields
              .filter((f) => f.season)
              .map((f) => (
                <option key={f.season!.id} value={f.season!.id}>
                  {f.name} · {cropLabel(f.season!.crop, lang)}
                </option>
              ))}
          </select>
          <span className="kd-input-icon">
            <ChevronDownIcon />
          </span>
        </div>

        <label className="kd-label" htmlFor="log-product">
          {d.product}
        </label>
        <div className="kd-input-wrap">
          <input
            id="log-product"
            type="text"
            className="kd-input"
            value={productName}
            readOnly
          />
          <span className="kd-input-icon">
            <ChevronDownIcon />
          </span>
        </div>

        <label className="kd-label" htmlFor="log-date">
          {d.sprayDate}
        </label>
        <div className="kd-input-wrap">
          <input
            id="log-date"
            type="date"
            className="kd-input"
            max={today}
            value={sprayedOn}
            onChange={(e) => setSprayedOn(e.target.value)}
            required
          />
          <span className="kd-input-icon">
            <CalendarIcon size={20} />
          </span>
        </div>
        <p className="kd-p" style={{ marginTop: -8 }}>
          {d.chooseTodayOrEarlier}
        </p>

        {errorMsg && (
          <div className="kd-error-box" role="alert">
            {errorMsg}
          </div>
        )}

        <button type="submit" className="kd-btn" disabled={busy}>
          <CheckIcon />
          <span>{busy ? "Saving…" : d.saveSpray}</span>
        </button>
        <Link href="/fields" className="kd-btn alt">
          {d.cancel}
        </Link>
      </form>
    </FarmerShell>
  );
}

export default function LogSprayPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading…</div>}>
      <LogSprayInner />
    </Suspense>
  );
}

