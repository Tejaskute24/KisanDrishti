"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { ArrowLeftIcon, LockIcon, Share2Icon } from "@/components/Icons";
import { LotStatusBadge } from "@/components/StatusBadge";
import { TimelineBar } from "@/components/TimelineBar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  SAMPLE_LOTS,
  SAMPLE_MEMBERSHIPS,
  SAMPLE_TODAY,
} from "@/lib/demo-fixtures";
import { cropLabel } from "@/lib/districts";
import {
  formatDayMonth,
  formatShortDate,
  harvestProgressPercent,
  t,
  todayInKolkata,
} from "@/lib/i18n";
import type { LotItem, Membership } from "@/lib/types";

function LotDetailInner() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { ready, role, lang, previewMode } = useAuth();
  const d = t(lang);
  const today = previewMode ? SAMPLE_TODAY : todayInKolkata();

  const [lot, setLot] = useState<LotItem | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [view, setView] = useState<"detail" | "share" | "withdrawn">(
    params.get("view") === "share"
      ? "share"
      : params.get("view") === "withdrawn"
      ? "withdrawn"
      : "detail"
  );
  const [selectedOrg, setSelectedOrg] = useState<Membership | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=farmer");
      return;
    }
    if (previewMode) {
      const found = SAMPLE_LOTS.find((l) => l.id === id) ?? SAMPLE_LOTS[0];
      setLot(found);
      setMemberships(SAMPLE_MEMBERSHIPS);
      setSelectedOrg(SAMPLE_MEMBERSHIPS[0]);
      return;
    }
    Promise.all([api.getLots(), api.getMemberships()])
      .then(([lotList, memList]) => {
        setLot(lotList.find((l) => l.id === id) ?? null);
        setMemberships(memList);
        if (memList[0]) setSelectedOrg(memList[0]);
      })
      .catch(() => setErrorMsg(d.errorGeneric));
  }, [ready, role, previewMode, id, router, d.errorGeneric]);

  const activeShare = lot?.shares?.find((s) => !s.revoked_at);
  const lotCode = lot?.code ?? lot?.id.slice(0, 8).toUpperCase() ?? "";
  const crop = lot ? cropLabel(lot.declaration.crop, lang) : "";
  const fieldName = lot?.field_name ?? lot?.declaration.field_name ?? "Field";

  const handleShare = async () => {
    if (!lot || !selectedOrg) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      if (!previewMode) {
        await api.shareLot(lot.id, selectedOrg.org_id);
      }
      setLot({
        ...lot,
        shares: [
          {
            org_id: selectedOrg.org_id,
            org_name: selectedOrg.name,
            granted_at: new Date().toISOString(),
            revoked_at: null,
          },
        ],
      });
      setView("detail");
    } catch {
      setErrorMsg(d.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async () => {
    if (!lot) return;
    const orgId = activeShare?.org_id ?? selectedOrg?.org_id;
    if (!orgId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      if (!previewMode) {
        await api.revokeLotShare(lot.id, orgId);
      }
      setLot({ ...lot, shares: [] });
      setView("withdrawn");
    } catch {
      setErrorMsg(d.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  if (view === "withdrawn") {
    return (
      <FarmerShell active="lots">
        <span className="kd-eyebrow">
          {fieldName}　 /　 {crop}
        </span>
        <h1 className="kd-h1">{d.accessWithdrawn}</h1>
        <section className="kd-section" style={{ borderTop: 0, paddingTop: 3 }}>
          <div style={{ marginBottom: 8 }}>
            <LockIcon />
          </div>
          <h2 className="kd-h2">{lotCode} is private</h2>
          <p className="kd-p">
            {selectedOrg?.name ?? "The organisation"} can no longer open this
            lot. Your field record is unchanged.
          </p>
          <Link href="/lots" className="kd-btn alt">
            <ArrowLeftIcon size={18} />
            {d.backToLots}
          </Link>
        </section>
      </FarmerShell>
    );
  }

  if (view === "share" && lot) {
    const targetOrg = selectedOrg ?? memberships[0];
    return (
      <FarmerShell active="lots">
        <span className="kd-eyebrow">
          {fieldName}　 /　 {crop}
        </span>
        <h1 className="kd-h1">{d.shareLot}</h1>

        {targetOrg ? (
          <section className="kd-section" style={{ borderTop: 0, paddingTop: 3 }}>
            <span className="kd-eyebrow">Consent　 /　 {lotCode}</span>
            <h2 className="kd-h2">Share with {targetOrg.name}?</h2>
            <p className="kd-p">
              Only this organisation will see the following record.
            </p>
            <div>
              <div className="kd-rule-row">
                <span>Lot</span>
                <b>
                  {crop} · {lot.quantity_kg} kg
                </b>
              </div>
              <div className="kd-rule-row">
                <span>Sprays</span>
                <b>Products and dates</b>
              </div>
              <div className="kd-rule-row">
                <span>Harvest</span>
                <b>Shared and current status</b>
              </div>
            </div>
            <p className="kd-p" style={{ marginTop: 12 }}>
              Other lots stay private. You can withdraw access at any time.
            </p>

            {errorMsg && (
              <div className="kd-error-box" role="alert">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              className="kd-btn"
              disabled={busy}
              onClick={() => void handleShare()}
            >
              <Share2Icon size={20} />
              {busy ? "Sharing…" : `Share with ${targetOrg.name}`}
            </button>
            <button
              type="button"
              className="kd-btn alt"
              onClick={() => setView("detail")}
            >
              {d.keepPrivate}
            </button>
          </section>
        ) : (
          <section className="kd-section">
            <p className="kd-p">
              Join an FPO or buyer with a join code before sharing this lot.
            </p>
            <Link href="/join" className="kd-btn">
              {d.joinTitle}
            </Link>
          </section>
        )}
      </FarmerShell>
    );
  }

  const win = lot?.declaration.harvest.windows?.[0];
  const isWaiting =
    lot?.declaration.harvest.status === "dated" &&
    lot.declaration.harvest.ready_after &&
    lot.declaration.harvest.ready_after > today;

  return (
    <FarmerShell active="lots">
      <span className="kd-eyebrow">
        {fieldName}　 /　 {crop}
      </span>
      <h1 className="kd-h1">{d.lotDetails}</h1>

      {errorMsg && (
        <div className="kd-error-box" role="alert">
          {errorMsg}
        </div>
      )}

      {lot && (
        <>
          <section className="kd-section" style={{ borderTop: 0, paddingTop: 3 }}>
            <div className="kd-row">
              <span className="kd-eyebrow">
                {lotCode}　 /　 {lot.quantity_kg} kg
              </span>
              {isWaiting && <LotStatusBadge badge="waiting" lang={lang} />}
            </div>
            <h2 className="kd-h2">
              {fieldName} · {crop}
            </h2>
            {win && (
              <TimelineBar
                percent={harvestProgressPercent(win.sprayed_on, win.ends_on, today)}
                leftLabel={formatShortDate(win.sprayed_on, lang)}
                rightLabel={formatShortDate(
                  lot.declaration.harvest.ready_after ?? win.ends_on,
                  lang
                )}
              />
            )}
            <div className="kd-rule-row" style={{ borderBottom: 0 }}>
              <span>{activeShare ? d.sharedWith : "Sharing"}</span>
              <b>{activeShare ? activeShare.org_name : d.privateLabel}</b>
            </div>
          </section>

          <section className="kd-section">
            <span className="kd-eyebrow">
              Snapshot · {formatDayMonth(lot.declaration.generated_at, lang)}
            </span>
            {lot.declaration.entries.length === 0 ? (
              <p className="kd-p" style={{ marginBottom: 0 }}>
                {d.noSpraysRecorded}
              </p>
            ) : (
              lot.declaration.entries.map((entry) => (
                <div key={entry.id} className="kd-rule-row">
                  <span>{formatShortDate(entry.sprayed_on, lang)}</span>
                  <b>
                    {[entry.ingredient, entry.formulation]
                      .filter(Boolean)
                      .join(" · ")}
                  </b>
                </div>
              ))
            )}
          </section>

          <button
            type="button"
            className="kd-btn"
            onClick={() => setView("share")}
          >
            <Share2Icon size={20} />
            {activeShare ? d.shareAnother : d.shareLot}
          </button>
          {(activeShare || previewMode) && (
            <button
              type="button"
              className="kd-btn alt"
              disabled={busy}
              onClick={() => void handleWithdraw()}
            >
              <LockIcon size={20} />
              {d.withdrawAccess}
            </button>
          )}
        </>
      )}
    </FarmerShell>
  );
}

export default function LotDetailPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading…</div>}>
      <LotDetailInner />
    </Suspense>
  );
}

