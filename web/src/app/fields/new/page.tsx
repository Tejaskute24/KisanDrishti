"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { CheckIcon, LandPlotIcon, PencilIcon } from "@/components/Icons";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { t } from "@/lib/i18n";

export default function AddFieldPage() {
  const { lang, previewMode } = useAuth();
  const router = useRouter();
  const d = t(lang);

  const [name, setName] = useState("");
  const [acres, setAcres] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = name.trim();
    const numAcres = Number.parseFloat(acres);
    if (!trimmed) {
      setErrorMsg("Enter a field name.");
      return;
    }
    if (!Number.isFinite(numAcres) || numAcres <= 0 || numAcres >= 1000) {
      setErrorMsg("Enter a positive area in acres (less than 1000).");
      return;
    }
    setBusy(true);
    try {
      if (!previewMode) {
        await api.createField(trimmed, numAcres);
      }
      router.push("/fields");
    } catch {
      setErrorMsg(d.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  return (
    <FarmerShell active="fields">
      <h1 className="kd-h1">{d.addField}</h1>
      <form onSubmit={(e) => void handleSubmit(e)}>
        <label className="kd-label" htmlFor="field-name">
          {d.fieldName}
        </label>
        <div className="kd-input-wrap">
          <input
            id="field-name"
            type="text"
            className="kd-input"
            placeholder="West field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <span className="kd-input-icon">
            <PencilIcon size={20} />
          </span>
        </div>

        <label className="kd-label" htmlFor="field-acres">
          {d.areaAcres}
        </label>
        <div className="kd-input-wrap">
          <input
            id="field-acres"
            type="number"
            inputMode="decimal"
            step="0.1"
            min="0.1"
            max="999"
            className="kd-input"
            placeholder="1.5"
            value={acres}
            onChange={(e) => setAcres(e.target.value)}
            required
          />
          <span className="kd-input-icon">
            <LandPlotIcon size={20} />
          </span>
        </div>

        {errorMsg && (
          <div className="kd-error-box" role="alert">
            {errorMsg}
          </div>
        )}

        <button type="submit" className="kd-btn" disabled={busy}>
          <CheckIcon />
          <span>{busy ? "Saving…" : d.saveField}</span>
        </button>
        <Link href="/fields" className="kd-btn alt">
          {d.cancel}
        </Link>
      </form>
    </FarmerShell>
  );
}

