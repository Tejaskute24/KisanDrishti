"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import { ChevronDownIcon, ChevronRightIcon, SearchIcon } from "@/components/Icons";
import { OrgShell } from "@/components/OrgShell";
import { LotStatusBadge } from "@/components/StatusBadge";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_ORG_BUYER, SAMPLE_ORG_FPO, SAMPLE_ORG_LOTS } from "@/lib/demo-fixtures";
import { DISTRICTS, cropLabel, districtLabel } from "@/lib/districts";
import { t } from "@/lib/i18n";
import type { LotBadge, OrgLotItem, OrgMe } from "@/lib/types";

export default function OrgLotsPage() {
  const { ready, role, lang, previewMode } = useAuth();
  const router = useRouter();
  const d = t(lang);

  const [org, setOrg] = useState<OrgMe | null>(null);
  const [lots, setLots] = useState<OrgLotItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | LotBadge>("");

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
      setLots(SAMPLE_ORG_LOTS);
      setLoading(false);
      return;
    }
    Promise.all([api.getOrgMe(), api.getOrgLots()])
      .then(([o, l]) => {
        setOrg(o);
        setLots(l);
        setError(null);
      })
      .catch(() => setError(d.errorGeneric))
      .finally(() => setLoading(false));
  }, [ready, role, previewMode, router, d.errorGeneric]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lots.filter((l) => {
      const code = (l.code ?? l.id).toLowerCase();
      if (q && !code.includes(q) && !l.farmer_label.toLowerCase().includes(q)) {
        return false;
      }
      if (districtFilter && l.district.toLowerCase() !== districtFilter.toLowerCase()) {
        return false;
      }
      if (statusFilter && l.badge !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [lots, search, districtFilter, statusFilter]);

  return (
    <OrgShell org={org} active="lots">
      <span className="kd-eyebrow">
        {org?.name ?? "Organisation"}　 /　{" "}
        {previewMode ? "Sample" : "Live"}
      </span>
      <h1 className="kd-h1">{d.sharedLots}</h1>

      <div className="kd-filter-row">
        <div>
          <label className="kd-label" htmlFor="lot-search">
            {d.search}
          </label>
          <div className="kd-input-wrap">
            <input
              id="lot-search"
              type="search"
              className="kd-input"
              placeholder={d.lotId}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <span className="kd-input-icon">
              <SearchIcon size={20} />
            </span>
          </div>
        </div>

        <div>
          <label className="kd-label" htmlFor="lot-district">
            {d.district}
          </label>
          <div className="kd-input-wrap">
            <select
              id="lot-district"
              className="kd-select"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
            >
              <option value="">{d.allDistricts}</option>
              {DISTRICTS.map((dist) => (
                <option key={dist.id} value={dist.id}>
                  {dist[lang]}
                </option>
              ))}
            </select>
            <span className="kd-input-icon">
              <ChevronDownIcon />
            </span>
          </div>
        </div>

        <div>
          <label className="kd-label" htmlFor="lot-status">
            {d.status}
          </label>
          <div className="kd-input-wrap">
            <select
              id="lot-status"
              className="kd-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "" | LotBadge)}
            >
              <option value="">{d.allStatuses}</option>
              <option value="waiting">{d.waiting}</option>
              <option value="flagged">{d.flagged}</option>
              <option value="clear">{d.waitingPeriodOver}</option>
              <option value="no_sprays">{d.noSpraysRecorded}</option>
              <option value="cannot_verify">{d.cannotVerify}</option>
            </select>
            <span className="kd-input-icon">
              <ChevronDownIcon />
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="kd-error-box" role="alert">
          {error}
        </div>
      )}

      {/* Desktop Table (Screen 49) */}
      <div className="kd-panel kd-org-desktop-table">
        {loading ? (
          <span className="kd-spinner" />
        ) : filtered.length === 0 ? (
          <p className="kd-p" style={{ margin: 0 }}>
            No lots match the current filters.
          </p>
        ) : (
          <div className="kd-table-wrap">
            <table className="kd-table" style={{ marginTop: 0 }}>
              <thead>
                <tr>
                  <th>{d.lotId}</th>
                  <th>{d.crop}</th>
                  <th>{d.district}</th>
                  <th>{d.weight}</th>
                  <th>{d.status}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((lot) => {
                  const code = lot.code ?? lot.id.slice(0, 8).toUpperCase();
                  return (
                    <tr
                      key={lot.id}
                      className="clickable"
                      tabIndex={0}
                      onClick={() => router.push(`/org/lots/${lot.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          router.push(`/org/lots/${lot.id}`);
                        }
                      }}
                    >
                      <td>{code}</td>
                      <td>{cropLabel(lot.crop, lang)}</td>
                      <td>{districtLabel(lot.district, lang)}</td>
                      <td>{lot.quantity_kg} kg</td>
                      <td>
                        <LotStatusBadge badge={lot.badge} lang={lang} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mobile Stacked List (Screen 52) */}
      <div className="kd-org-mobile-cards">
        {loading ? (
          <span className="kd-spinner" />
        ) : filtered.length === 0 ? (
          <p className="kd-p">No lots match the current filters.</p>
        ) : (
          filtered.map((lot, idx) => {
            const code = lot.code ?? lot.id.slice(0, 8).toUpperCase();
            return (
              <Link
                key={lot.id}
                href={`/org/lots/${lot.id}`}
                className="kd-section"
                style={{
                  display: "block",
                  textDecoration: "none",
                  ...(idx === 0 ? { borderTop: 0, paddingTop: 6 } : {}),
                }}
              >
                <div className="kd-row">
                  <span className="kd-eyebrow">{code}</span>
                  <LotStatusBadge badge={lot.badge} lang={lang} />
                </div>
                <h2 className="kd-h2">
                  {cropLabel(lot.crop, lang)} · {lot.quantity_kg} kg
                </h2>
                <div className="kd-row">
                  <span>{districtLabel(lot.district, lang)}</span>
                  <ChevronRightIcon size={20} />
                </div>
              </Link>
            );
          })
        )}
      </div>

      <p className="kd-p">
        Showing {filtered.length} of {lots.length} shared lots
      </p>
    </OrgShell>
  );
}

