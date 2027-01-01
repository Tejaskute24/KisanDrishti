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

const QC_LABELS = {
  mr: {
    pest: "कीड",
    selectPest: "कीड निवडा (ऐच्छिक)",
    formulation: "फॉर्म्युलेशन",
    selectFormulation: "फॉर्म्युलेशन निवडा",
    loadingOptions: "पर्याय शोधत आहे...",
    noOptions: "या पिकासाठी आणि उत्पादनासाठी यादीत पर्याय नाहीत.",
  },
  hi: {
    pest: "कीट",
    selectPest: "कीट चुनें (वैकल्पिक)",
    formulation: "फॉर्म्युलेशन",
    selectFormulation: "फॉर्म्युलेशन चुनें",
    loadingOptions: "विकल्प लोड हो रहे हैं...",
    noOptions: "इस फसल और उत्पाद के लिए सूची में विकल्प नहीं हैं।",
  },
  en: {
    pest: "Pest",
    selectPest: "Select pest (optional)",
    formulation: "Formulation",
    selectFormulation: "Select formulation",
    loadingOptions: "Loading options...",
    noOptions: "No listed pests/formulations for this crop and product.",
  },
};

export default function QuickCheckPage() {
  const { ready, role, lang, district, previewMode } = useAuth();
  const router = useRouter();
  const d = t(lang);
  const qcl = QC_LABELS[lang];

  const [crop, setCrop] = useState("onion");
  const [product, setProduct] = useState("");
  const [pest, setPest] = useState("");
  const [formulation, setFormulation] = useState("");
  const [pestOptions, setPestOptions] = useState<string[]>([]);
  const [formulationOptions, setFormulationOptions] = useState<string[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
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

  useEffect(() => {
    setPest("");
    setFormulation("");
    setPestOptions([]);
    setFormulationOptions([]);
    setResult(null);
    if (previewMode) return;
    const trimmed = product.trim();
    if (!trimmed) {
      setLoadingOptions(false);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setLoadingOptions(true);
      api
        .registryOptions({ crop, product: trimmed, lang }, ctrl.signal)
        .then((opts) => {
          setPestOptions(opts.pests);
          setFormulationOptions(opts.formulations);
          if (opts.formulations.length === 1) {
            setFormulation(opts.formulations[0]);
          }
        })
        .catch(() => {
          if (!ctrl.signal.aborted) {
            setPestOptions([]);
            setFormulationOptions([]);
          }
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoadingOptions(false);
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [crop, product, lang, previewMode]);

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
        product: product.trim(),
        pest: pest || undefined,
        formulation: formulation || undefined,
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
                <option value="soybean">Soybean</option>
                <option value="onion">Onion</option>
                <option value="apple">Apple</option>
                <option value="banana">Banana</option>
                <option value="ber">Ber</option>
                <option value="brinjal">Brinjal</option>
                <option value="cardamom">Cardamom</option>
                <option value="castor">Castor</option>
                <option value="cauliflower">Cauliflower</option>
                <option value="chickpea">Chickpea</option>
                <option value="chilli">Chilli</option>
                <option value="citrus">Citrus</option>
                <option value="cotton">Cotton</option>
                <option value="grape">Grape</option>
                <option value="groundnut">Groundnut</option>
                <option value="guava">Guava</option>
                <option value="jute">Jute</option>
                <option value="maize">Maize</option>
                <option value="mango">Mango</option>
                <option value="okra">Okra (Bhindi)</option>
                <option value="pea">Pea</option>
                <option value="pomegranate">Pomegranate</option>
                <option value="potato">Potato</option>
                <option value="radish">Radish</option>
                <option value="rice">Rice (Paddy)</option>
                <option value="sorghum">Sorghum (Jowar)</option>
                <option value="sugarcane">Sugarcane</option>
                <option value="sunflower">Sunflower</option>
                <option value="tapioca">Tapioca</option>
                <option value="tea">Tea</option>
                <option value="tobacco">Tobacco</option>
                <option value="tomato">Tomato</option>
                <option value="tur">Tur (Pigeon Pea)</option>
                <option value="turnip">Turnip</option>
                <option value="vegetables">Vegetables</option>
                <option value="wheat">Wheat</option>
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

            {loadingOptions && (
              <p className="kd-p" style={{ fontSize: 14, marginTop: 6 }}>
                {qcl.loadingOptions}
              </p>
            )}

            {!previewMode && pestOptions.length > 0 && (
              <>
                <label className="kd-label" htmlFor="qc-pest">
                  {qcl.pest}
                </label>
                <div className="kd-input-wrap">
                  <select
                    id="qc-pest"
                    className="kd-select"
                    value={pest}
                    onChange={(e) => setPest(e.target.value)}
                  >
                    <option value="">{qcl.selectPest}</option>
                    {pestOptions.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <span className="kd-input-icon">
                    <ChevronDownIcon />
                  </span>
                </div>
              </>
            )}

            {!previewMode && formulationOptions.length > 1 && (
              <>
                <label className="kd-label" htmlFor="qc-formulation">
                  {qcl.formulation}
                </label>
                <div className="kd-input-wrap">
                  <select
                    id="qc-formulation"
                    className="kd-select"
                    value={formulation}
                    onChange={(e) => setFormulation(e.target.value)}
                  >
                    <option value="">{qcl.selectFormulation}</option>
                    {formulationOptions.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                  <span className="kd-input-icon">
                    <ChevronDownIcon />
                  </span>
                </div>
              </>
            )}

            {!previewMode &&
              product.trim() &&
              !loadingOptions &&
              pestOptions.length === 0 &&
              formulationOptions.length === 0 && (
                <p className="kd-p" style={{ fontSize: 14, marginTop: 6 }}>
                  {qcl.noOptions}
                </p>
              )}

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
