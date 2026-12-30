"use client";

import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { ChevronDownIcon, ScanIcon, SearchIcon } from "@/components/Icons";
import { VerdictCard } from "@/components/VerdictCard";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_VERDICTS } from "@/lib/demo-fixtures";
import { districtLabel } from "@/lib/districts";
import { t } from "@/lib/i18n";
import type { Verdict } from "@/lib/types";

export default function QuickCheckPage() {
  const { ready, role, lang, district, previewMode } = useAuth();
  const router = useRouter();
  const d = t(lang);

  const [crop, setCrop] = useState("onion");
  const [pest, setPest] = useState("Thrips");
  const [product, setProduct] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Verdict | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=farmer");
      return;
    }
    if (previewMode) {
      setProduct("Sample E");
      setResult(SAMPLE_VERDICTS.E);
    }
  }, [ready, role, previewMode, router]);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product.trim()) {
      setErrorMsg("Enter a product name.");
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    if (previewMode) {
      const lower = product.toLowerCase();
      if (lower.includes("sample a")) setResult(SAMPLE_VERDICTS.A);
      else if (lower.includes("sample b")) setResult(SAMPLE_VERDICTS.B);
      else if (lower.includes("sample c")) setResult(SAMPLE_VERDICTS.C);
      else if (lower.includes("sample d")) setResult(SAMPLE_VERDICTS.D);
      else setResult(SAMPLE_VERDICTS.E);
      setBusy(false);
      return;
    }
    try {
      const v = await api.quickCheck({
        crop,
        pest,
        product: product.trim(),
        lang,
      });
      setResult(v);
    } catch {
      setErrorMsg(d.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  return (
    <FarmerShell
      active="quick-check"
      desktopSidebar
      desktopHeaderLeft={`Farmer tools　 /　 ${districtLabel(district, lang)}`}
    >
      <div className="kd-quick-inner">
        <span className="kd-eyebrow">Farmer tools</span>
        <h1 className="kd-h1">{d.quickCheckTitle}</h1>
        <p className="kd-p">{d.quickCheckNote}</p>

        <div className="kd-two-col" style={{ marginTop: 24 }}>
          <form onSubmit={(e) => void handleCheck(e)} className="kd-section" style={{ marginTop: 0 }}>
            <label className="kd-label" htmlFor="qc-crop">
              {d.crop}
            </label>
            <div className="kd-input-wrap">
              <select
                id="qc-crop"
                className="kd-select"
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
              >
                <option value="onion">Onion</option>
                <option value="soybean">Soybean</option>
              </select>
              <span className="kd-input-icon">
                <ChevronDownIcon />
              </span>
            </div>

            <label className="kd-label" htmlFor="qc-pest">
              Pest
            </label>
            <div className="kd-input-wrap">
              <select
                id="qc-pest"
                className="kd-select"
                value={pest}
                onChange={(e) => setPest(e.target.value)}
              >
                <option value="Thrips">Thrips</option>
                <option value="Caterpillar">Caterpillar</option>
                <option value="">Any / Not sure</option>
              </select>
              <span className="kd-input-icon">
                <ChevronDownIcon />
              </span>
            </div>

            <label className="kd-label" htmlFor="qc-product">
              {d.product}
            </label>
            <div className="kd-input-wrap">
              <input
                id="qc-product"
                type="text"
                className="kd-input"
                placeholder="Enter product or ingredient"
                value={product}
                onChange={(e) => setProduct(e.target.value)}
              />
              <span className="kd-input-icon">
                <SearchIcon size={20} />
              </span>
            </div>

            {errorMsg && (
              <div className="kd-error-box" role="alert">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              className="kd-btn"
              style={{ maxWidth: 380 }}
              disabled={busy}
            >
              <ScanIcon />
              <span>{busy ? d.checking : d.checkLabel}</span>
            </button>
          </form>

          <div>
            {result ? (
              <>
                <span className="kd-eyebrow">
                  {result.is_sample ? "Sample result" : d.sampleResult}
                </span>
                {/* allowLog=false enforces quick check NEVER writes a spray record */}
                <VerdictCard
                  verdict={result}
                  lang={lang}
                  district={district}
                  allowLog={false}
                />
              </>
            ) : (
              <section className="kd-section kd-surface-box gray">
                <p className="kd-p" style={{ margin: 0 }}>
                  Enter a crop and product to check the verified list. Quick
                  checks do not create spray log entries.
                </p>
              </section>
            )}
          </div>
        </div>
      </div>
    </FarmerShell>
  );
}

