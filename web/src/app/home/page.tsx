"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import {
  BellIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  KeyboardIcon,
  MicIcon,
} from "@/components/Icons";
import { TimelineBar } from "@/components/TimelineBar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_FIELDS, SAMPLE_TODAY } from "@/lib/demo-fixtures";
import { cropLabel, districtLabel, langShortCode } from "@/lib/districts";
import {
  formatDayMonth,
  formatShortDate,
  harvestProgressPercent,
  t,
  todayInKolkata,
} from "@/lib/i18n";
import type { FieldItem, Lang } from "@/lib/types";

export default function FarmerHomePage() {
  const { ready, role, lang, district, previewMode, setLang } = useAuth();
  const router = useRouter();
  const d = t(lang);

  const [fields, setFields] = useState<FieldItem[]>([]);
  const [alertCount, setAlertCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  const today = previewMode ? SAMPLE_TODAY : todayInKolkata();

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=farmer");
      return;
    }
    if (previewMode) {
      setFields(SAMPLE_FIELDS);
      setAlertCount(0);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all([api.getFields(), api.getAlerts()])
      .then(([fieldList, alertResp]) => {
        if (!active) return;
        setFields(fieldList);
        setAlertCount(alertResp.alerts.length + alertResp.notices.length);
        setError(null);
        setLoading(false);

        fieldList.forEach((f) => {
          if (!f.season) return;
          const seasonId = f.season.id;
          api
            .getSprayLog(seasonId)
            .then((log) => {
              if (!active) return;
              setFields((prev) =>
                prev.map((item) =>
                  item.id === f.id
                    ? { ...item, harvest: log.harvest, spray_count: log.entries.length }
                    : item
                )
              );
            })
            .catch(() => {
              // Keep field visible even if this log request fails
            });
        });
      })
      .catch(() => {
        if (!active) return;
        setError(d.errorGeneric);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ready, role, previewMode, router, d.errorGeneric]);

  const handleLangChange = async (code: Lang) => {
    setLangMenuOpen(false);
    await setLang(code, true);
  };

  return (
    <FarmerShell active="home" homeMode>
      <div className="kd-farmcover">
        <div className="kd-row">
          <span className="kd-eyebrow">
            {districtLabel(district, lang)}　 /　 {formatShortDate(today, lang)}
          </span>
          <div style={{ position: "relative" }}>
            <button
              type="button"
              className="kd-lang-trigger"
              aria-haspopup="listbox"
              aria-expanded={langMenuOpen}
              onClick={() => setLangMenuOpen((v) => !v)}
            >
              <span>{langShortCode(lang)}</span>
              <ChevronDownIcon size={18} />
            </button>
            {langMenuOpen && (
              <div
                role="listbox"
                aria-label={d.chooseLang}
                style={{
                  position: "absolute",
                  right: 0,
                  top: "100%",
                  background: "#ffffff",
                  color: "#192f25",
                  border: "1px solid #d6dacf",
                  borderRadius: 5,
                  minWidth: 112,
                  zIndex: 40,
                }}
              >
                {(["mr", "hi", "en"] as Lang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    role="option"
                    aria-selected={lang === code}
                    onClick={() => void handleLangChange(code)}
                    style={{
                      display: "block",
                      width: "100%",
                      textAlign: "left",
                      padding: "10px 14px",
                      minHeight: 44,
                      background: lang === code ? "#f0f3ec" : "transparent",
                      border: 0,
                      font: "700 15px Mukta, sans-serif",
                      cursor: "pointer",
                      color: "#192f25",
                    }}
                  >
                    {code === "mr" ? "मराठी" : code === "hi" ? "हिंदी" : "English"}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <h1>{d.canISpray}</h1>
      </div>

      <div className="kd-voice-bar">
        <Link href="/ask?mode=voice">
          <MicIcon size={20} />
          <span>{d.tapToAsk}</span>
        </Link>
        <Link href="/ask?mode=type">
          <KeyboardIcon size={20} />
          <span>{d.typeQuestion}</span>
        </Link>
      </div>

      <Link
        href="/alerts"
        className="kd-rule-row"
        style={{ marginBottom: 19, borderBottom: "1px solid #e5ece2" }}
      >
        <b className="kd-flex">
          <BellIcon size={20} />
          <span>
            {alertCount > 0
              ? `${alertCount} ${d.alerts}`
              : d.todayNoAlerts}
          </span>
        </b>
        <ChevronRightIcon size={20} />
      </Link>

      <div className="kd-row" style={{ marginBottom: 4 }}>
        <h2 className="kd-h2" style={{ margin: 0 }}>
          {d.myFields}
        </h2>
        <Link
          href="/fields"
          style={{ fontWeight: 700, textDecoration: "none", fontSize: 16 }}
        >
          {d.viewAll}
        </Link>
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
      ) : fields.length === 0 ? (
        <section className="kd-section">
          <p className="kd-p">{d.noFieldsYet}</p>
          <Link href="/fields/new" className="kd-btn">
            {d.addField}
          </Link>
        </section>
      ) : (
        <div className="kd-home-fields-grid">
          {fields.slice(0, 4).map((f) => {
            const harvest = f.harvest;
            const activeWin = harvest?.windows?.[0];
            const isDated = harvest?.status === "dated" && harvest.ready_after;
            return (
              <Link
                key={f.id}
                href={
                  isDated ? `/fields/${f.id}/harvest` : `/fields/${f.id}`
                }
                className="kd-section"
                style={{ display: "block", textDecoration: "none", margin: "10px 0" }}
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
                <h2 className="kd-h2" style={{ marginTop: 4 }}>
                  {f.season ? cropLabel(f.season.crop, lang) : f.name}
                </h2>
                {isDated && activeWin ? (
                  <>
                    <b style={{ display: "block" }}>
                      {lang === "mr"
                        ? `${formatDayMonth(harvest.ready_after, lang)}नंतर काढणी`
                        : lang === "hi"
                        ? `${formatDayMonth(harvest.ready_after, lang)} के बाद कटाई`
                        : `${d.readyAfter} ${formatDayMonth(harvest.ready_after, lang)}`}
                    </b>
                    <TimelineBar
                      percent={harvestProgressPercent(
                        activeWin.sprayed_on,
                        activeWin.ends_on,
                        today
                      )}
                      leftLabel={formatShortDate(activeWin.sprayed_on, lang)}
                      rightLabel={formatShortDate(harvest.ready_after, lang)}
                    />
                  </>
                ) : (
                  <p className="kd-p" style={{ marginBottom: 0 }}>
                    {d.noSpraysRecorded}
                  </p>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </FarmerShell>
  );
}

