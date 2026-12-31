"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { FertiliserGuide } from "@/components/FertiliserGuide";
import { LeafPhoto } from "@/components/LeafPhoto";
import { ChevronDownIcon, ClockIcon, PlusIcon } from "@/components/Icons";
import { TimelineBar } from "@/components/TimelineBar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_FIELDS, SAMPLE_TODAY } from "@/lib/demo-fixtures";
import { cropLabel } from "@/lib/districts";
import {
  formatDayMonth,
  formatLongDate,
  formatShortDate,
  harvestProgressPercent,
  t,
  todayInKolkata,
} from "@/lib/i18n";
import type { FieldItem } from "@/lib/types";

function FieldDetailInner() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { ready, role, lang, previewMode } = useAuth();
  const d = t(lang);

  const [field, setField] = useState<FieldItem | null>(null);
  const [sprayCount, setSprayCount] = useState<number>(0);
  const [showNewSeason, setShowNewSeason] = useState(
    params.get("newSeason") === "1"
  );
  const [newCrop, setNewCrop] = useState("soybean");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const today = previewMode ? SAMPLE_TODAY : todayInKolkata();

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=farmer");
      return;
    }
    if (previewMode) {
      const f =
        SAMPLE_FIELDS.find((x) => x.id === id) ?? SAMPLE_FIELDS[0];
      setField(f);
      setSprayCount(f.spray_count ?? 2);
      setNewCrop(f.season?.crop === "onion" ? "soybean" : "onion");
      return;
    }
    api
      .getFields()
      .then((list) => {
        const found = list.find((x) => x.id === id) ?? null;
        setField(found);
        if (found?.season) {
          setNewCrop(found.season.crop === "onion" ? "soybean" : "onion");
          api
            .getSprayLog(found.season.id)
            .then((res) => {
              setSprayCount(res.entries.length);
              setField((prev) =>
                prev && prev.id === found.id
                  ? { ...prev, harvest: res.harvest, spray_count: res.entries.length }
                  : prev
              );
            })
            .catch(() => {});
        }
      })
      .catch(() => setErrorMsg(d.errorGeneric));
  }, [ready, role, previewMode, id, router, d.errorGeneric]);

  const handleStartSeason = async () => {
    if (!field) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      if (!previewMode) {
        await api.startSeason(field.id, newCrop);
      }
      router.push("/fields");
    } catch {
      setErrorMsg(d.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  if (showNewSeason && field) {
    const curCrop = field.season ? cropLabel(field.season.crop, lang) : "current";
    return (
      <FarmerShell active="fields">
        <span className="kd-eyebrow">
          {field.name}　 /　 {curCrop}
        </span>
        <h1 className="kd-h1">{d.startNewSeason}</h1>

        <label className="kd-label" htmlFor="new-season-crop">
          {d.newCrop}
        </label>
        <div className="kd-input-wrap">
          <select
            id="new-season-crop"
            className="kd-select"
            value={newCrop}
            onChange={(e) => setNewCrop(e.target.value)}
          >
            <option value="soybean">{cropLabel("soybean", lang)}</option>
            <option value="onion">{cropLabel("onion", lang)}</option>
          </select>
          <span className="kd-input-icon">
            <ChevronDownIcon />
          </span>
        </div>

        <section className="kd-section kd-surface-box gold">
          <h2 className="kd-h2" style={{ color: "#774500", marginTop: 0 }}>
            Close the {curCrop.toLowerCase()} season?
          </h2>
          <p className="kd-p" style={{ color: "#774500", marginBottom: 0 }}>
            Starting {cropLabel(newCrop, lang).toLowerCase()} closes your current{" "}
            {curCrop.toLowerCase()} season. Your past spray records stay in the
            log.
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
          onClick={() => void handleStartSeason()}
        >
          {busy
            ? "Starting…"
            : `Close season and start ${cropLabel(newCrop, lang).toLowerCase()}`}
        </button>
        <button
          type="button"
          className="kd-btn alt"
          onClick={() => setShowNewSeason(false)}
        >
          Keep {curCrop.toLowerCase()} season
        </button>
      </FarmerShell>
    );
  }

  const h = field?.harvest;
  const activeWin = h?.windows?.[0];
  const isDated = h?.status === "dated" && h.ready_after;

  return (
    <FarmerShell active="fields">
      <span className="kd-eyebrow">
        {field?.name ?? "Field"}　 /　{" "}
        {field?.season ? cropLabel(field.season.crop, lang) : "No season"}
      </span>
      <h1 className="kd-h1">{d.cropSeasons}</h1>

      {errorMsg && (
        <div className="kd-error-box" role="alert">
          {errorMsg}
        </div>
      )}

      {field && (
        <>
          <section className="kd-section" style={{ borderTop: 0, paddingTop: 3 }}>
            <div className="kd-row">
              <span className="kd-eyebrow">
                {field.name} · {field.area_acres}{" "}
                {field.area_acres === 1 ? "acre" : "acres"}
              </span>
              {isDated && (
                <em className="kd-badge gold">
                  <ClockIcon size={16} />
                  {d.waiting}
                </em>
              )}
            </div>
            <h2 className="kd-h2">
              {field.season ? cropLabel(field.season.crop, lang) : field.name}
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
          </section>

          <section className="kd-section">
            <span className="kd-eyebrow">{d.currentSeason}</span>
            <h2 className="kd-h2">
              {field.season ? cropLabel(field.season.crop, lang) : "—"}
            </h2>
            {field.season && (
              <p className="kd-p">
                Since {formatLongDate(field.season.started_on, lang)}
              </p>
            )}
            <Link
              href={`/fields/${field.id}/log`}
              className="kd-rule-row"
            >
              <span>{d.sprayLog}</span>
              <b>
                {sprayCount} {sprayCount === 1 ? "entry" : "entries"} →
              </b>
            </Link>
            <Link
              href={`/fields/${field.id}/harvest`}
              className="kd-rule-row"
            >
              <span>{d.harvestReadiness}</span>
              <b>{d.view}</b>
            </Link>
          </section>

          {field.season && !previewMode && (
            <FertiliserGuide crop={field.season.crop} acres={field.area_acres} lang={lang} />
          )}

          {field.season && !previewMode && (
            <LeafPhoto crop={field.season.crop} lang={lang} />
          )}

          <button
            type="button"
            className="kd-btn"
            onClick={() => setShowNewSeason(true)}
          >
            <PlusIcon />
            {d.startNewSeason}
          </button>
        </>
      )}
    </FarmerShell>
  );
}

export default function FieldDetailPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading…</div>}>
      <FieldDetailInner />
    </Suspense>
  );
}

