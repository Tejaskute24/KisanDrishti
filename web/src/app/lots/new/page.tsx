"use client";

import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { ArrowRightIcon, ChevronDownIcon, LockIcon, ScaleIcon } from "@/components/Icons";
import { LotStatusBadge } from "@/components/StatusBadge";
import { TimelineBar } from "@/components/TimelineBar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_FIELDS, SAMPLE_TODAY } from "@/lib/demo-fixtures";
import { cropLabel } from "@/lib/districts";
import {
  formatShortDate,
  harvestProgressPercent,
  t,
  todayInKolkata,
} from "@/lib/i18n";
import type { FieldItem } from "@/lib/types";

export default function CreateLotPage() {
  const { ready, role, lang, previewMode } = useAuth();
  const router = useRouter();
  const d = t(lang);
  const today = previewMode ? SAMPLE_TODAY : todayInKolkata();

  const [fields, setFields] = useState<FieldItem[]>([]);
  const [seasonId, setSeasonId] = useState("");
  const [kg, setKg] = useState("");
  const [previewStep, setPreviewStep] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=farmer");
      return;
    }
    if (previewMode) {
      setFields(SAMPLE_FIELDS);
      setSeasonId(SAMPLE_FIELDS[0].season?.id ?? "");
      setKg("480");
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
        const f = enriched.find((x) => x.season);
        if (f?.season) setSeasonId(f.season.id);
      })
      .catch(() => setErrorMsg(d.errorGeneric));
  }, [ready, role, previewMode, router, d.errorGeneric]);

  const selectedField = fields.find((f) => f.season?.id === seasonId) ?? fields[0];
  const qty = Number.parseFloat(kg);

  const handlePreview = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!seasonId) {
      setErrorMsg("Choose a field with an active season.");
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setErrorMsg("Enter a positive weight in kilograms.");
      return;
    }
    setPreviewStep(true);
  };

  const handleCreate = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      if (previewMode) {
        router.push("/lots/sample-lot-on-204");
        return;
      }
      const created = await api.createLot(seasonId, qty);
      router.push(`/lots/${created.id}`);
    } catch {
      setErrorMsg(d.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  if (previewStep && selectedField) {
    const win = selectedField.harvest?.windows?.[0];
    const isWaiting =
      selectedField.harvest?.status === "dated" &&
      selectedField.harvest.ready_after &&
      selectedField.harvest.ready_after > today;
    return (
      <FarmerShell active="lots">
        <span className="kd-eyebrow">
          {selectedField.name}　 /　{" "}
          {selectedField.season ? cropLabel(selectedField.season.crop, lang) : ""}
        </span>
        <h1 className="kd-h1">{d.previewRecord}</h1>

        <section className="kd-section" style={{ borderTop: 0, paddingTop: 3 }}>
          <span className="kd-eyebrow">
            {selectedField.name}　 /　 {qty} kg
          </span>
          <h2 className="kd-h2">
            {selectedField.season ? cropLabel(selectedField.season.crop, lang) : ""}
          </h2>
          {isWaiting && (
            <div style={{ margin: "6px 0 8px" }}>
              <LotStatusBadge badge="waiting" lang={lang} />
            </div>
          )}
          {win && (
            <TimelineBar
              percent={harvestProgressPercent(win.sprayed_on, win.ends_on, today)}
              leftLabel={formatShortDate(win.sprayed_on, lang)}
              rightLabel={formatShortDate(
                selectedField.harvest?.ready_after ?? win.ends_on,
                lang
              )}
            />
          )}
          <div style={{ marginTop: 12 }}>
            {(selectedField.harvest?.windows ?? []).map((w) => (
              <div key={w.spray_id} className="kd-rule-row">
                <span>{formatShortDate(w.sprayed_on, lang)}</span>
                <b>{[w.ingredient, w.formulation].filter(Boolean).join(" · ")}</b>
              </div>
            ))}
          </div>
        </section>

        <p className="kd-p">{d.freezeNote}</p>

        {errorMsg && (
          <div className="kd-error-box" role="alert">
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          className="kd-btn"
          disabled={busy}
          onClick={() => void handleCreate()}
        >
          <LockIcon size={20} />
          {busy ? "Creating…" : d.createPrivateLot}
        </button>
        <button
          type="button"
          className="kd-btn alt"
          onClick={() => setPreviewStep(false)}
        >
          {d.cancel}
        </button>
      </FarmerShell>
    );
  }

  return (
    <FarmerShell active="lots">
      <span className="kd-eyebrow">
        {selectedField?.name ?? "Field"}　 /　{" "}
        {selectedField?.season ? cropLabel(selectedField.season.crop, lang) : ""}
      </span>
      <h1 className="kd-h1">{d.createLot}</h1>

      <form onSubmit={handlePreview}>
        <label className="kd-label" htmlFor="lot-season">
          {d.fieldAndSeason}
        </label>
        <div className="kd-input-wrap">
          <select
            id="lot-season"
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

        <label className="kd-label" htmlFor="lot-kg">
          {d.weightKg}
        </label>
        <div className="kd-input-wrap">
          <input
            id="lot-kg"
            type="number"
            inputMode="decimal"
            min="1"
            step="any"
            className="kd-input"
            placeholder="480"
            value={kg}
            onChange={(e) => setKg(e.target.value)}
            required
          />
          <span className="kd-input-icon">
            <ScaleIcon size={20} />
          </span>
        </div>

        <p className="kd-p">Review the spray record before creating your lot.</p>

        {errorMsg && (
          <div className="kd-error-box" role="alert">
            {errorMsg}
          </div>
        )}

        <button type="submit" className="kd-btn">
          <ArrowRightIcon />
          {d.previewRecord}
        </button>
      </form>
    </FarmerShell>
  );
}

