"use client";

import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { cropLabel, districtLabel, pestLabel } from "@/lib/districts";
import { formatLongDate, formatShortDate, t } from "@/lib/i18n";
import { speakBrowser, stopBrowserSpeech } from "@/lib/speech";
import type { HelpContact, Lang, Verdict } from "@/lib/types";
import {
  BanIcon,
  BookPlusIcon,
  CircleCheckIcon,
  CircleHelpIcon,
  CircleXIcon,
  OctagonAlertIcon,
  PhoneIcon,
  SquareIcon,
  Volume2Icon,
} from "./Icons";

function verdictSummaryText(v: Verdict, lang: Lang): string {
  const d = t(lang);
  if (v.status === "registered") {
    const wait =
      v.wait_days === null ? d.waitingUnknown : `${v.wait_days} ${d.days}`;
    return `${d.registeredTitle}. ${cropLabel(v.crop, lang)}. ${d.waitingPeriod}: ${wait}.`;
  }
  if (v.status === "banned") {
    return `${d.bannedTitle}. ${v.ban?.note ?? "This product appears on the ban list."}`;
  }
  if (v.status === "restricted") {
    return `${d.restrictedTitle}. ${v.ban?.note ?? "Use is restricted under the notification."}`;
  }
  if (v.status === "not_approved") {
    return `${d.notApprovedTitle}.`;
  }
  return `${d.unknownTitle}. ${d.waitingUnknown}.`;
}

export function VerdictCard({
  verdict,
  lang,
  district,
  spokenText,
  audioKey,
  contacts,
  coveredCrops,
  allowLog = true,
  onLogSpray,
  onAlreadySprayed,
}: {
  verdict: Verdict;
  lang: Lang;
  district: string;
  spokenText?: string;
  audioKey?: string | null;
  contacts?: HelpContact[];
  coveredCrops?: string[];
  allowLog?: boolean;
  onLogSpray?: () => void;
  onAlreadySprayed?: () => void;
}) {
  const d = t(lang);
  const [speaking, setSpeaking] = useState(false);

  const player = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => player.current?.pause(), []);

  const toggleSpeak = async () => {
    if (speaking) {
      stopBrowserSpeech();
      player.current?.pause();
      setSpeaking(false);
      return;
    }
    if (audioKey) {
      const blob = await api.audio(audioKey).catch(() => null);
      if (blob) {
        const audio = new Audio(URL.createObjectURL(blob));
        audio.onended = () => setSpeaking(false);
        player.current = audio;
        setSpeaking(true);
        await audio.play().catch(() => setSpeaking(false));
        return;
      }
    }
    const text = spokenText || verdictSummaryText(verdict, lang);
    speakBrowser(text, lang, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const productTitle = [verdict.ingredient, verdict.formulation]
    .filter(Boolean)
    .join(" · ");
  const cropPest = [
    cropLabel(verdict.crop, lang),
    verdict.pest ? pestLabel(verdict.pest, lang) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  // Conservative mapping: any unrecognized status falls through to unknown.
  const status =
    verdict.status === "registered" ||
    verdict.status === "banned" ||
    verdict.status === "restricted" ||
    verdict.status === "not_approved"
      ? verdict.status
      : "unknown";

  const boxClass =
    status === "registered"
      ? "mint"
      : status === "banned"
      ? "red"
      : status === "restricted"
      ? "orange"
      : status === "not_approved"
      ? "gold"
      : "gray";

  const icon =
    status === "registered" ? (
      <CircleCheckIcon />
    ) : status === "banned" ? (
      <OctagonAlertIcon />
    ) : status === "restricted" ? (
      <BanIcon />
    ) : status === "not_approved" ? (
      <CircleXIcon />
    ) : (
      <CircleHelpIcon />
    );

  const title =
    status === "registered"
      ? d.registeredTitle
      : status === "banned"
      ? d.bannedTitle
      : status === "restricted"
      ? d.restrictedTitle
      : status === "not_approved"
      ? d.notApprovedTitle
      : d.unknownTitle;

  const desc =
    status === "registered"
      ? verdict.is_sample
        ? "Sample A matches the crop and pest in this example."
        : "Matches an active verified label entry for this crop and pest."
      : status === "banned"
      ? verdict.ban?.note || "This product appears on the ban list."
      : status === "restricted"
      ? verdict.ban?.note || "Use is restricted under the notification."
      : status === "not_approved"
      ? verdict.reason === "pest_not_listed"
        ? `Listed for ${cropLabel(verdict.crop, lang).toLowerCase()}, but not against this pest.`
        : `This label does not cover ${cropLabel(verdict.crop, lang).toLowerCase()}.`
      : verdict.reason === "crop_not_covered"
      ? coveredCrops && coveredCrops.length > 0
        ? `No verified pesticide label data is loaded for ${cropLabel(verdict.crop, lang)} yet. Currently verified crops: ${coveredCrops.map((c) => cropLabel(c, lang)).join(", ")}.`
        : `No verified pesticide label data is loaded for ${cropLabel(verdict.crop, lang)} yet.`
      : "We could not match this formulation to a verified entry.";

  const hasDose =
    status === "registered" &&
    verdict.dose &&
    (verdict.dose.text ||
      verdict.dose.product_per_acre_approx !== null &&
        verdict.dose.product_per_acre_approx !== undefined);

  const doseText = !hasDose
    ? null
    : verdict.dose?.product_per_acre_approx !== null &&
      verdict.dose?.product_per_acre_approx !== undefined
    ? `${verdict.dose.product_per_acre_approx} ${verdict.dose.unit ?? ""}`.trim()
    : verdict.dose?.text ?? null;

  const distName = districtLabel(district, lang);

  return (
    <div>
      <div className={`kd-status-box ${boxClass}`} role="status" aria-live="polite">
        {icon}
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>

      <section className="kd-section">
        <span className="kd-eyebrow">
          {productTitle || "Product"}　 /　 {cropPest}
        </span>

        {status === "registered" && (
          <div>
            {doseText && (
              <div className="kd-rule-row">
                <span>{verdict.dose?.product_per_acre_approx != null ? d.approxDose : d.labelText}</span>
                <b>{doseText}</b>
              </div>
            )}
            <div className="kd-rule-row">
              <span>{d.waitingPeriod}</span>
              <b>
                {verdict.wait_days === null
                  ? d.waitingUnknown
                  : `${verdict.wait_days} ${d.days}`}
              </b>
            </div>
            {verdict.source && (
              <p className="kd-p">
                {verdict.source.list}
                <br />
                {formatLongDate(verdict.source.as_on, lang)}
                {verdict.source.page ? ` · Page ${verdict.source.page}` : ""}
                {verdict.source.row ? ` · Row ${verdict.source.row}` : ""}
              </p>
            )}
            {allowLog && onLogSpray && (
              <button type="button" className="kd-btn" onClick={onLogSpray}>
                <BookPlusIcon />
                {d.logSpray}
              </button>
            )}
          </div>
        )}

        {status === "banned" && (
          <div>
            <h2 className="kd-h2">Ban notification</h2>
            <p className="kd-p">
              {verdict.ban?.ref
                ? `${verdict.is_sample ? "Sample reference" : "Reference"} · ${verdict.ban.ref}`
                : "Listed on the official ban notification."}
            </p>
            <Link href="/help" className="kd-btn alt">
              <PhoneIcon />
              {d.askKvk}
            </Link>
          </div>
        )}

        {status === "restricted" && (
          <div>
            <h2 className="kd-h2">
              {verdict.ban?.ref
                ? `Notification · ${verdict.ban.ref}`
                : "Restriction notice"}
            </h2>
            <p className="kd-p">
              Ask your local KVK to explain which restrictions apply.
            </p>
            <Link href="/help" className="kd-btn">
              <PhoneIcon />
              {d.askKvk}
            </Link>
          </div>
        )}

        {status === "not_approved" && (
          <div>
            <h2 className="kd-h2">Crop mismatch</h2>
            <p className="kd-p">
              Registration for a different crop does not cover this use.
            </p>
            <Link href="/help" className="kd-btn">
              <PhoneIcon />
              {d.askKvk}
            </Link>
          </div>
        )}

        {status === "unknown" && (
          <div>
            <h2 className="kd-h2">{d.waitingUnknown}</h2>
            <p className="kd-p">Call a local expert before deciding.</p>
            {contacts && contacts.length > 0 ? (
              <a
                href={`tel:${contacts[0].phone.split(";")[0].trim()}`}
                className="kd-btn alt"
              >
                <PhoneIcon />
                Call {contacts[0].name}
              </a>
            ) : (
              <Link href="/help" className="kd-btn alt">
                <PhoneIcon />
                Call {distName} KVK
              </Link>
            )}
            {allowLog && onAlreadySprayed && (
              <button
                type="button"
                className="kd-btn alt"
                onClick={onAlreadySprayed}
              >
                <BookPlusIcon />
                {d.alreadySprayed}
              </button>
            )}
          </div>
        )}
      </section>

      {verdict.alerts && verdict.alerts.length > 0 && (
        <section className="kd-section" aria-label={d.districtTab}>
          <span className="kd-eyebrow">{d.districtTab}</span>
          {verdict.alerts.map((a, i) => (
            <div key={`${a.issued_on}-${i}`} style={{ marginTop: i > 0 ? 12 : 4 }}>
              <span className="kd-eyebrow">
                {a.source} · {formatShortDate(a.issued_on, lang)}
                {a.is_sample ? " · SAMPLE" : ""}
              </span>
              <h2 className="kd-h2">{a.pest || a.crop || a.kind}</h2>
              <p className="kd-p">{a.body}</p>
              {a.url && (
                <a
                  href={a.url}
                  target="_blank"
                  rel="noreferrer"
                  className="kd-btn alt"
                >
                  Open official bulletin →
                </a>
              )}
            </div>
          ))}
        </section>
      )}

      <button type="button" className="kd-btn alt" onClick={toggleSpeak}>
        {speaking ? <SquareIcon size={18} /> : <Volume2Icon />}
        {speaking ? d.stopAudio : d.listen}
      </button>
    </div>
  );
}

