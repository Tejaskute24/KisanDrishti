"use client";

import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import { ChevronDownIcon, SearchIcon } from "@/components/Icons";
import { OrgShell } from "@/components/OrgShell";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_ORG_FPO, SAMPLE_ORG_MEMBERS } from "@/lib/demo-fixtures";
import { DISTRICTS, districtLabel } from "@/lib/districts";
import { formatLongDate, t } from "@/lib/i18n";
import type { OrgMe, OrgMember } from "@/lib/types";

export default function OrgMembersPage() {
  const { ready, role, lang, previewMode } = useAuth();
  const router = useRouter();
  const d = t(lang);

  const [org, setOrg] = useState<OrgMe | null>(null);
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=org");
      return;
    }
    // Strict FPO-only route guard
    if (role !== "fpo" && !previewMode) {
      router.replace(role === "buyer" ? "/org" : "/home");
      return;
    }
    if (previewMode) {
      setOrg(SAMPLE_ORG_FPO);
      setMembers(SAMPLE_ORG_MEMBERS);
      setLoading(false);
      return;
    }
    Promise.all([api.getOrgMe(), api.getOrgMembers()])
      .then(([o, m]) => {
        if (o.kind !== "fpo") {
          router.replace("/org");
          return;
        }
        setOrg(o);
        setMembers(m);
        setError(null);
      })
      .catch(() => setError(d.errorGeneric))
      .finally(() => setLoading(false));
  }, [ready, role, previewMode, router, d.errorGeneric]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (q && !m.label.toLowerCase().includes(q)) return false;
      if (
        districtFilter &&
        (m.district ?? "").toLowerCase() !== districtFilter.toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }, [members, search, districtFilter]);

  return (
    <OrgShell org={org} active="members">
      <span className="kd-eyebrow">
        {org?.name ?? "FPO"}　 /　{" "}
        {previewMode ? "Sample records" : "Live records"}
      </span>
      <h1 className="kd-h1">{d.members}</h1>

      <div className="kd-two-col" style={{ gridTemplateColumns: "1.4fr 1fr", gap: 14 }}>
        <div>
          <label className="kd-label" htmlFor="mem-search">
            {d.search}
          </label>
          <div className="kd-input-wrap">
            <input
              id="mem-search"
              type="search"
              className="kd-input"
              placeholder={d.memberId}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <span className="kd-input-icon">
              <SearchIcon size={20} />
            </span>
          </div>
        </div>
        <div>
          <label className="kd-label" htmlFor="mem-district">
            {d.district}
          </label>
          <div className="kd-input-wrap">
            <select
              id="mem-district"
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
      </div>

      {error && (
        <div className="kd-error-box" role="alert">
          {error}
        </div>
      )}

      <section className="kd-panel">
        {loading ? (
          <span className="kd-spinner" />
        ) : filtered.length === 0 ? (
          <p className="kd-p" style={{ margin: 0 }}>
            No members match the current filters.
          </p>
        ) : (
          <div className="kd-table-wrap">
            <table className="kd-table" style={{ marginTop: 0 }}>
              <thead>
                <tr>
                  <th>{d.memberId}</th>
                  <th>{d.district}</th>
                  <th>{d.joined}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={`${m.label}-${m.joined_at}`}>
                    <td>{m.label}</td>
                    <td>{districtLabel(m.district, lang)}</td>
                    <td>{formatLongDate(m.joined_at, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </OrgShell>
  );
}

