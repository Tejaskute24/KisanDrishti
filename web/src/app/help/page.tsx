"use client";

import React, { useEffect, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { ChevronDownIcon, PhoneIcon } from "@/components/Icons";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_KVK_CONTACTS } from "@/lib/demo-fixtures";
import { DISTRICTS, districtLabel } from "@/lib/districts";
import { t } from "@/lib/i18n";
import type { HelpContact } from "@/lib/types";

export default function HelpPage() {
  const { lang, district: ctxDistrict, previewMode, user, setDistrict } = useAuth();
  const d = t(lang);
  const [selectedDistrict, setSelectedDistrict] = useState(ctxDistrict || "Nashik");
  const [contacts, setContacts] = useState<HelpContact[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSelectedDistrict(ctxDistrict || "Nashik");
  }, [ctxDistrict]);

  useEffect(() => {
    if (previewMode || !user) {
      setContacts(
        SAMPLE_KVK_CONTACTS[selectedDistrict] ?? SAMPLE_KVK_CONTACTS.Nashik
      );
      return;
    }
    setLoading(true);
    api
      .getHelp()
      .then((list) => setContacts(list))
      .catch(() => setContacts([]))
      .finally(() => setLoading(false));
  }, [previewMode, user, selectedDistrict]);

  const handleDistrictChange = async (next: string) => {
    setSelectedDistrict(next);
    if (!previewMode && user) {
      setLoading(true);
      await setDistrict(next, true);
      api
        .getHelp()
        .then((list) => setContacts(list))
        .catch(() => setContacts([]))
        .finally(() => setLoading(false));
    }
  };

  const primary = contacts[0];

  return (
    <FarmerShell active="help">
      <div className="kd-help-photo" aria-hidden="true" />
      <span className="kd-eyebrow">{d.localSupport}</span>
      <h1 className="kd-h1">{d.kvkHelp}</h1>

      <label className="kd-label" htmlFor="kvk-district">
        {d.district}
      </label>
      <div className="kd-input-wrap">
        <select
          id="kvk-district"
          className="kd-select"
          value={selectedDistrict}
          onChange={(e) => void handleDistrictChange(e.target.value)}
        >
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

      {loading ? (
        <div className="kd-section" aria-busy="true">
          <span className="kd-spinner" />
        </div>
      ) : contacts.length === 0 ? (
        <section className="kd-section">
          <p className="kd-p">
            No KVK contact found for {districtLabel(selectedDistrict, lang)}.
          </p>
        </section>
      ) : (
        <section className="kd-section">
          <span className="kd-eyebrow">Krishi Vigyan Kendra</span>
          <h2 className="kd-h2">
            {previewMode ? `${districtLabel(selectedDistrict, lang)} KVK` : primary.name}
          </h2>
          <p className="kd-p">Ask about a product, label or waiting period.</p>
          {contacts.map((c) => {
            const firstPhone = c.phone.split(";")[0].trim();
            return (
              <div key={`${c.name}-${firstPhone}`} style={{ marginBottom: 10 }}>
                <a href={`tel:${firstPhone}`} className="kd-btn">
                  <PhoneIcon />
                  {contacts.length === 1
                    ? d.callKvk
                    : `Call ${c.name} (${firstPhone})`}
                </a>
                {contacts.length > 1 && (
                  <p className="kd-p" style={{ fontSize: 14, marginTop: -4 }}>
                    {c.phone}
                  </p>
                )}
              </div>
            );
          })}
          <p className="kd-p" style={{ marginTop: 14 }}>
            {d.kvkReadyTip}
          </p>
        </section>
      )}
    </FarmerShell>
  );
}

