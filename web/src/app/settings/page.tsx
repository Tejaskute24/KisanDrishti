"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { ChevronDownIcon, LogOutIcon, TrashIcon } from "@/components/Icons";
import { useAuth } from "@/lib/auth-context";
import { DISTRICTS } from "@/lib/districts";
import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

function SettingsInner() {
  const router = useRouter();
  const params = useSearchParams();
  const {
    lang: ctxLang,
    district: ctxDistrict,
    setLang,
    setDistrict,
    signOut,
    deleteAccount,
  } = useAuth();
  const d = t(ctxLang);

  const [selectedLang, setSelectedLang] = useState<Lang>(ctxLang);
  const [selectedDistrict, setSelectedDistrict] = useState<string>(ctxDistrict);
  const [savedNotice, setSavedNotice] = useState(false);
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(
    params.get("delete") === "2"
      ? 2
      : params.get("delete") === "1"
      ? 1
      : 0
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSelectedLang(ctxLang);
    setSelectedDistrict(ctxDistrict);
  }, [ctxLang, ctxDistrict]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setSavedNotice(false);
    await setLang(selectedLang, true);
    await setDistrict(selectedDistrict, true);
    setBusy(false);
    setSavedNotice(true);
  };

  const handleSignOut = async () => {
    await signOut();
    router.push("/sign-in?tab=farmer");
  };

  const handleDeleteFinal = async () => {
    setBusy(true);
    try {
      await deleteAccount();
      router.push("/sign-in?tab=farmer");
    } finally {
      setBusy(false);
    }
  };

  if (deleteStep === 1) {
    return (
      <FarmerShell active="home">
        <span className="kd-eyebrow">{d.settings}　 /　 1 of 2</span>
        <h1 className="kd-h1">{d.deleteAccount}?</h1>
        <section className="kd-section" style={{ borderTop: 0, paddingTop: 3 }}>
          <h2 className="kd-h2">{d.reviewChoice}</h2>
          <p className="kd-p">{d.deleteWarn}</p>
        </section>
        <button
          type="button"
          className="kd-btn danger"
          onClick={() => setDeleteStep(2)}
        >
          <TrashIcon />
          {d.continueBtn}
        </button>
        <button
          type="button"
          className="kd-btn alt"
          onClick={() => setDeleteStep(0)}
        >
          {d.keepAccount}
        </button>
      </FarmerShell>
    );
  }

  if (deleteStep === 2) {
    return (
      <FarmerShell active="home">
        <span className="kd-eyebrow">{d.settings}　 /　 2 of 2</span>
        <h1 className="kd-h1">{d.deleteAccount}?</h1>
        <section className="kd-section" style={{ borderTop: 0, paddingTop: 3 }}>
          <h2 className="kd-h2">{d.cannotUndo}</h2>
          <p className="kd-p">{d.deleteWarn}</p>
        </section>
        <button
          type="button"
          className="kd-btn danger"
          disabled={busy}
          onClick={() => void handleDeleteFinal()}
        >
          <TrashIcon />
          {busy ? "Deleting…" : d.permanentlyDelete}
        </button>
        <button
          type="button"
          className="kd-btn alt"
          onClick={() => setDeleteStep(0)}
        >
          {d.keepAccount}
        </button>
      </FarmerShell>
    );
  }

  return (
    <FarmerShell active="home">
      <h1 className="kd-h1">{d.settings}</h1>

      <form onSubmit={(e) => void handleSave(e)}>
        <label className="kd-label" htmlFor="set-lang">
          {d.language}
        </label>
        <div className="kd-input-wrap">
          <select
            id="set-lang"
            className="kd-select"
            value={selectedLang}
            onChange={(e) => setSelectedLang(e.target.value as Lang)}
          >
            <option value="mr">मराठी</option>
            <option value="hi">हिंदी</option>
            <option value="en">English</option>
          </select>
          <span className="kd-input-icon">
            <ChevronDownIcon />
          </span>
        </div>

        <label className="kd-label" htmlFor="set-district">
          {d.district}
        </label>
        <div className="kd-input-wrap">
          <select
            id="set-district"
            className="kd-select"
            value={selectedDistrict}
            onChange={(e) => setSelectedDistrict(e.target.value)}
          >
            {DISTRICTS.map((dist) => (
              <option key={dist.id} value={dist.id}>
                {dist[selectedLang]}
              </option>
            ))}
          </select>
          <span className="kd-input-icon">
            <ChevronDownIcon />
          </span>
        </div>

        {savedNotice && (
          <div className="kd-section kd-surface-box mint" role="status">
            {d.saved}
          </div>
        )}

        <button type="submit" className="kd-btn" disabled={busy}>
          {d.saveChanges}
        </button>
      </form>

      <section className="kd-section">
        <Link href="/join" className="kd-rule-row">
          <span>{d.joinTitle}</span>
          <span>→</span>
        </Link>
        <Link href="/help" className="kd-rule-row">
          <span>{d.kvkHelp}</span>
          <span>→</span>
        </Link>
        <button
          type="button"
          className="kd-rule-row"
          style={{
            width: "100%",
            background: "transparent",
            border: 0,
            cursor: "pointer",
            font: "400 17px/1.3 Mukta, sans-serif",
          }}
          onClick={() => void handleSignOut()}
        >
          <span>{d.navSignOut}</span>
          <LogOutIcon size={20} />
        </button>
      </section>

      <p className="kd-p" style={{ marginTop: 22 }}>
        Clearing browser data can make you lose access to this account.
      </p>
      <button
        type="button"
        className="kd-btn alt"
        onClick={() => setDeleteStep(1)}
      >
        <TrashIcon />
        {d.deleteAccount}
      </button>
    </FarmerShell>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading…</div>}>
      <SettingsInner />
    </Suspense>
  );
}

