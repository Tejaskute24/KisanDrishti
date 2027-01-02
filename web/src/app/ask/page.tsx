"use client";

import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import {
  ArrowRightIcon,
  CameraIcon,
  KeyboardIcon,
  MicIcon,
  PencilIcon,
  RotateCcwIcon,
  SendIcon,
  SquareIcon,
} from "@/components/Icons";
import { PacketPhoto } from "@/components/PacketPhoto";
import { VerdictCard } from "@/components/VerdictCard";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { SAMPLE_FIELDS, SAMPLE_KVK_CONTACTS, SAMPLE_VERDICTS } from "@/lib/demo-fixtures";
import { cropLabel, districtLabel, langDisplayName, pestLabel } from "@/lib/districts";
import { formatLongDate, t } from "@/lib/i18n";
import { loadVerdict, saveVerdict } from "@/lib/lastVerdict";
import {
  isSpeechRecognitionSupported,
  startBrowserListening,
} from "@/lib/speech";
import { startRecording } from "@/lib/recorder";
import type {
  AskChoice,
  AskResponse,
  FieldItem,
  HelpContact,
  Verdict,
} from "@/lib/types";

type AskStep =
  | "voice"
  | "type"
  | "confirm"
  | "pest"
  | "formulation"
  | "two"
  | "photo"
  | "checking"
  | "verdict";

const OUTDATED = {
  mr: (d: string) => `नेटवर्क नाही. हे ${d} चे उत्तर आहे, आता बदलले असू शकते.`,
  hi: (d: string) => `नेटवर्क नहीं है। यह ${d} का जवाब है, अब बदल गया हो सकता है।`,
  en: (d: string) => `No network. This answer is from ${d} and may be outdated.`,
};

function AskInner() {
  const { ready, role, lang, district, previewMode } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const d = t(lang);

  const [step, setStep] = useState<AskStep>("voice");
  const [question, setQuestion] = useState("");
  const [crop, setCrop] = useState("onion");
  const [pest, setPest] = useState<string | null>(null);
  const [formulation, setFormulation] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [promptText, setPromptText] = useState("");
  const [choices, setChoices] = useState<AskChoice[]>([]);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [spokenText, setSpokenText] = useState<string | undefined>(undefined);
  const [audioKey, setAudioKey] = useState<string | null>(null);
  const [savedOn, setSavedOn] = useState<string | null>(null);
  const [contacts, setContacts] = useState<HelpContact[]>([]);
  const [fields, setFields] = useState<FieldItem[]>([]);
  const [coveredCrops, setCoveredCrops] = useState<string[] | null>(null);
  const [selectedSeasonId, setSelectedSeasonId] = useState<string | undefined>(
    undefined
  );

  const [listening, setListening] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stopListenRef = useRef<(() => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestGenRef = useRef(0);

  // Load farmer fields for crop/season context
  useEffect(() => {
    if (!ready) return;
    if (!role && !previewMode) {
      router.replace("/sign-in?tab=farmer");
      return;
    }
    if (previewMode) {
      setFields(SAMPLE_FIELDS);
      setSelectedSeasonId(SAMPLE_FIELDS[0].season?.id);
      setCrop("onion");
      return;
    }
    api
      .getFields()
      .then((list) => {
        setFields(list);
        const withSeason = list.find((f) => f.season);
        if (withSeason?.season) {
          setSelectedSeasonId(withSeason.season.id);
          setCrop(withSeason.season.crop);
        }
      })
      .catch(() => {
        // leave default crop onion
      });
    api
      .registryCoverage()
      .then((res) => setCoveredCrops(res.crops))
      .catch(() => setCoveredCrops(null));
  }, [ready, role, previewMode, router]);

  // Honor explicit URL mode / sample query parameters
  useEffect(() => {
    const mode = params.get("mode");
    const sample = params.get("sample")?.toUpperCase();
    const qStep = params.get("step");

    if (sample && ["A", "B", "C", "D", "E"].includes(sample)) {
      const sv = SAMPLE_VERDICTS[sample as "A" | "B" | "C" | "D" | "E"];
      setQuestion("Can I use sample A on onion?");
      setCrop("onion");
      setPest("Thrips");
      setFormulation(sv.formulation);
      setVerdict(sv);
      setContacts(SAMPLE_KVK_CONTACTS[district] ?? SAMPLE_KVK_CONTACTS.Nashik);
      setStep("verdict");
      return;
    }
    if (qStep === "confirm") {
      setQuestion("Can I use sample A on onion?");
      setPromptText("Did you mean sample A?");
      setChoices([
        { id: "yes", label: d.yesRight },
        { id: "no", label: d.noChange },
      ]);
      setStep("confirm");
    } else if (qStep === "pest") {
      setQuestion("Can I use sample A on onion?");
      setPromptText(d.whichPest);
      setChoices([
        { id: "Thrips", label: pestLabel("Thrips", lang) },
        { id: "Caterpillar", label: pestLabel("Caterpillar", lang) },
        { id: "other_or_not_sure", label: pestLabel("other_or_not_sure", lang) },
      ]);
      setStep("pest");
    } else if (qStep === "formulation") {
      setQuestion("Can I use sample A on onion?");
      setPromptText(d.whichFormulation);
      setChoices([
        { id: "EC", label: "Sample A · EC" },
        { id: "WP", label: "Sample A · WP" },
        { id: "other_or_not_sure", label: pestLabel("other_or_not_sure", lang) },
      ]);
      setStep("formulation");
    } else if (qStep === "two") {
      setQuestion("Can I use sample A on onion?");
      setPromptText(d.mixingNotChecked);
      setChoices([
        { id: "Sample A", label: "Sample A" },
        { id: "Sample B", label: "Sample B" },
      ]);
      setStep("two");
    } else if (qStep === "photo") {
      setQuestion("Can I use sample A on onion?");
      setStep("photo");
    } else if (qStep === "checking") {
      setQuestion("Can I use sample A on onion?");
      setFormulation("EC");
      setPest("Thrips");
      setStep("checking");
    } else if (mode === "type") {
      setStep("type");
    } else if (mode === "voice") {
      setStep("voice");
    }
  }, [params, district, d.yesRight, d.noChange, d.whichPest, d.whichFormulation, d.mixingNotChecked, lang]);

  // Cleanup listeners/requests on unmount
  useEffect(() => {
    return () => {
      stopListenRef.current?.();
      abortRef.current?.abort();
    };
  }, []);

  const stopVoice = useCallback(() => {
    stopListenRef.current?.();
    stopListenRef.current = null;
    setListening(false);
  }, []);

  const resetAll = useCallback(() => {
    stopVoice();
    abortRef.current?.abort();
    setSessionId(null);
    setPest(null);
    setFormulation(null);
    setVerdict(null);
    setSpokenText(undefined);
    setAudioKey(null);
    setSavedOn(null);
    setErrorMsg(null);
    setSpeechNote(null);
    setStep("voice");
  }, [stopVoice]);

  const applyResponse = useCallback((res: AskResponse) => {
    if (res.type === "question") {
      setSessionId(res.session_id);
      setPromptText(res.prompt);
      setChoices(res.choices);
      if (res.crop) setCrop(res.crop);
      if (res.ask === "confirm") setStep("confirm");
      else if (res.ask === "pest") setStep("pest");
      else if (res.ask === "formulation") setStep("formulation");
      else if (res.ask === "product") setStep("two");
      else if (res.ask === "packet_photo") setStep("photo");
      return;
    }
    if (res.type === "verdict") {
      setVerdict(res.verdict);
      if (res.verdict.crop) setCrop(res.verdict.crop);
      setSpokenText(res.spoken_text);
      setAudioKey(res.speech?.audio_key ?? null);
      setStep("verdict");
      return;
    }
    // needs_human -> unknown verdict
    setVerdict({
      id: res.verdict_id,
      status: "unknown",
      reason: res.reason,
      crop,
      pest,
      ingredient: res.heard || null,
      formulation,
      dose: null,
      wait_days: null,
      ban: null,
      source: null,
    });
    setContacts(res.contacts);
    setSpokenText(res.spoken_text);
    setAudioKey(res.speech?.audio_key ?? null);
    setStep("verdict");
  }, [crop, pest, formulation]);

  const submitAsk = useCallback(
    async (opts: { text?: string; answer?: string; useSession?: boolean }) => {
      const textToSend = (opts.text ?? question).trim();
      if (!opts.useSession && !textToSend) {
        setErrorMsg("Enter a crop and product name.");
        return;
      }

      stopVoice();
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const myGen = ++requestGenRef.current;

      setErrorMsg(null);
      setSavedOn(null);
      setStep("checking");

      if (previewMode) {
        // Explicit sample preview flow
        setTimeout(() => {
          if (myGen !== requestGenRef.current) return;
          const lower = textToSend.toLowerCase();
          if (lower.includes("sample b")) {
            setVerdict(SAMPLE_VERDICTS.B);
          } else if (lower.includes("sample c")) {
            setVerdict(SAMPLE_VERDICTS.C);
          } else if (lower.includes("sample d")) {
            setVerdict(SAMPLE_VERDICTS.D);
          } else if (lower.includes("sample e")) {
            setVerdict(SAMPLE_VERDICTS.E);
            setContacts(SAMPLE_KVK_CONTACTS[district] ?? SAMPLE_KVK_CONTACTS.Nashik);
          } else {
            setVerdict(SAMPLE_VERDICTS.A);
          }
          setStep("verdict");
        }, 450);
        return;
      }

      try {
        const res = await api.ask(
          opts.useSession && sessionId
            ? {
                session_id: sessionId,
                answer: opts.answer,
                lang,
                crop,
              }
            : {
                text: textToSend,
                lang,
                crop,
                season_id: selectedSeasonId,
              },
          ctrl.signal
        );
        if (myGen !== requestGenRef.current) return;
        if (!opts.useSession) saveVerdict(lang, crop, textToSend, res);
        applyResponse(res);
      } catch (err) {
        if (myGen !== requestGenRef.current) return;
        if (err instanceof ApiError && err.status === 0 && !opts.useSession) {
          const saved = loadVerdict(lang, crop, textToSend);
          if (saved) {
            applyResponse(saved.res);
            setSavedOn(saved.savedOn);
            return;
          }
        }
        if (err instanceof Error && err.name === "AbortError") {
          setStep("type");
          return;
        }
        setErrorMsg(
          err instanceof ApiError && err.code === "VALIDATION"
            ? err.message
            : err instanceof ApiError
            ? `${d.errorGeneric} (${err.code}${err.status ? ` ${err.status}` : ""})`
            : d.errorGeneric
        );
        setStep("type");
      }
    },
    [
      question,
      stopVoice,
      previewMode,
      district,
      sessionId,
      lang,
      crop,
      selectedSeasonId,
      applyResponse,
      d.errorGeneric,
    ]
  );

  const toggleVoice = () => {
    if (listening) {
      stopVoice();
      return;
    }
    setSpeechNote(null);
    setErrorMsg(null);
    // With a speech server configured, record and send; otherwise the browser listens.
    if (process.env.NEXT_PUBLIC_VOICE === "server" && !previewMode) {
      setListening(true);
      startRecording((wav) => {
        setListening(false);
        setSpeechNote(d.checking);
        api
          .askVoice(wav, lang, selectedSeasonId, crop)
          .then((res) => {
            setSpeechNote(null);
            applyResponse(res);
          })
          .catch((err) => {
            setSpeechNote(
              err instanceof ApiError && err.status === 400
                ? "Could not hear that clearly. Say it again or type it."
                : "Could not listen right now. Please type your question."
            );
          });
      })
        .then((stop) => {
          stopListenRef.current = stop;
        })
        .catch(() => {
          setListening(false);
          setSpeechNote("Microphone permission denied. Please type your question.");
        });
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      setSpeechNote("Voice input is not supported in this browser. Please type your question.");
      return;
    }
    setListening(true);
    stopListenRef.current = startBrowserListening(
      lang,
      (transcript, isFinal) => {
        setQuestion(transcript);
        if (isFinal) {
          stopVoice();
        }
      },
      (code) => {
        stopVoice();
        if (code === "not-allowed" || code === "permission-denied") {
          setSpeechNote("Microphone permission denied. Please type your question.");
        } else if (code === "no-speech") {
          setSpeechNote("No speech heard. Tap the mic again or type your question.");
        } else {
          setSpeechNote("Could not listen right now. Please type your question.");
        }
      },
      () => {
        setListening(false);
      }
    );
  };

  const handleLogFromVerdict = () => {
    if (!verdict) return;
    const qs = new URLSearchParams();
    if (verdict.id) qs.set("verdict_id", verdict.id);
    if (verdict.ingredient) qs.set("product", [verdict.ingredient, verdict.formulation].filter(Boolean).join(" · "));
    if (selectedSeasonId) qs.set("season_id", selectedSeasonId);
    if (verdict.crop) qs.set("crop", verdict.crop);
    // The spray must go on a field growing the crop that was checked.
    const match = fields.find((f) => f.season?.crop === verdict.crop);
    if (match?.season) qs.set("season_id", match.season.id);
    else qs.delete("season_id");
    router.push(`/log/new?${qs.toString()}`);
  };

  const currentFieldName =
    fields.find((f) => f.season?.id === selectedSeasonId)?.name ??
    "North field";

  const activeContent = (
    <>
      {step === "voice" && (
        <div>
          <span className="kd-eyebrow">
            {d.askEyebrow}　 /　 {langDisplayName(lang)}
          </span>
          <h1 className="kd-h1">{d.askTitle}</h1>

          <label className="kd-label" htmlFor="ask-crop">
            {d.crop}
          </label>
          <select
            id="ask-crop"
            className="kd-input"
            value={crop}
            onChange={(e) => {
              setCrop(e.target.value);
              setSelectedSeasonId(fields.find((f) => f.season?.crop === e.target.value)?.season?.id);
            }}
          >
            {(() => {
              const allCrops = [
                "soybean",
                "onion",
                "apple",
                "banana",
                "ber",
                "brinjal",
                "cardamom",
                "castor",
                "cauliflower",
                "chickpea",
                "chilli",
                "citrus",
                "cotton",
                "grape",
                "groundnut",
                "guava",
                "jute",
                "maize",
                "mango",
                "okra",
                "pea",
                "pomegranate",
                "potato",
                "radish",
                "rice",
                "sorghum",
                "sugarcane",
                "sunflower",
                "tapioca",
                "tea",
                "tobacco",
                "tomato",
                "tur",
                "turnip",
                "vegetables",
                "wheat",
              ];
              const coveredSet = new Set(coveredCrops ?? []);
              const ordered = coveredCrops
                ? [
                    ...allCrops.filter((c) => coveredSet.has(c)),
                    ...allCrops.filter((c) => !coveredSet.has(c)),
                  ]
                : allCrops;
              const suffix =
                lang === "mr"
                  ? " (अजून पडताळणी नाही)"
                  : lang === "hi"
                  ? " (अभी सत्यापित नहीं)"
                  : " (not verified yet)";
              return ordered.map((c) => (
                <option key={c} value={c}>
                  {cropLabel(c, lang)}
                  {coveredCrops && !coveredSet.has(c) ? suffix : ""}
                </option>
              ));
            })()}
          </select>

          <section className="kd-section kd-surface-box dark" style={{ textAlign: "center", padding: "26px 19px" }}>
            <button
              type="button"
              className={`kd-mic-circle${listening ? " pulse" : ""}`}
              aria-label={listening ? d.stopListening : d.tapToAsk}
              aria-pressed={listening}
              onClick={toggleVoice}
            >
              <MicIcon />
            </button>
            <p style={{ color: "#ffffff", fontWeight: 700, margin: "4px 0 10px" }}>
              {listening ? d.listening : d.tapToAsk}
            </p>
            {question && (
              <p
                style={{
                  color: "#ffffff",
                  fontWeight: 700,
                  fontSize: 21,
                  lineHeight: 1.25,
                  margin: "8px 0 14px",
                  textAlign: "left",
                }}
              >
                “{question}”
              </p>
            )}
            {listening ? (
              <button
                type="button"
                className="kd-btn alt"
                onClick={stopVoice}
              >
                <SquareIcon size={18} />
                {d.stopListening}
              </button>
            ) : question ? (
              <button
                type="button"
                className="kd-btn"
                style={{ background: "#ffce69", color: "#163922" }}
                onClick={() => void submitAsk({ text: question })}
              >
                <SendIcon size={18} />
                {d.checkProduct}
              </button>
            ) : null}
          </section>

          {speechNote && (
            <div className="kd-info-box" role="status">
              {speechNote}
            </div>
          )}

          <label className="kd-label" htmlFor="ask-inline-input">
            {d.orTypeQuestion}
          </label>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitAsk({ text: question });
            }}
          >
            <div className="kd-input-wrap">
              <input
                id="ask-inline-input"
                type="text"
                className="kd-input"
                placeholder={d.enterCropAndProduct}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <button
                type="submit"
                className="kd-input-btn"
                aria-label={d.checkProduct}
              >
                <SendIcon size={20} />
              </button>
            </div>
          </form>

          {errorMsg && (
            <div className="kd-error-box" role="alert">
              {errorMsg}
            </div>
          )}

          <button type="button" className="kd-btn alt" onClick={() => setStep("photo")}>
            <CameraIcon />
            {d.packetPhoto}
          </button>

          <p className="kd-p">{d.coverageNote}</p>
        </div>
      )}

      {step === "type" && (
        <div>
          <span className="kd-eyebrow">
            {d.askEyebrow}　 /　 {langDisplayName(lang)}
          </span>
          <h1 className="kd-h1">{d.typeTitle}</h1>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitAsk({ text: question });
            }}
          >
            <label className="kd-label" htmlFor="ask-type-input">
              {d.cropAndProduct}
            </label>
            <p className="kd-p" style={{ marginTop: 4 }}>
              {d.typeHint}
            </p>
            <div className="kd-input-wrap">
              <input
                id="ask-type-input"
                type="text"
                className="kd-input"
                placeholder="Can I use sample A on onion?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                autoFocus
              />
              <span className="kd-input-icon">
                <PencilIcon size={20} />
              </span>
            </div>

            {errorMsg && (
              <div className="kd-error-box" role="alert">
                {errorMsg}
              </div>
            )}

            <button type="submit" className="kd-btn">
              <SendIcon size={20} />
              {d.checkProduct}
            </button>
          </form>

          <button
            type="button"
            className="kd-btn alt"
            onClick={() => setStep("voice")}
          >
            <MicIcon size={20} />
            {d.useVoice}
          </button>
        </div>
      )}

      {step !== "voice" && step !== "type" && step !== "verdict" && (
        <div>
          <span className="kd-eyebrow">
            {d.askEyebrow}　 /　 {cropLabel(crop, lang)}
          </span>
          <h1 className="kd-h1">{d.checkTitle}</h1>
          <span className="kd-eyebrow">{d.yourQuestion}</span>
          <h2 className="kd-h2">{question || "—"}</h2>

          <section className="kd-section">
            {step === "confirm" && (
              <>
                <h2 className="kd-h2">{promptText || "Did you mean this product?"}</h2>
                <p className="kd-p">Crop · {cropLabel(crop, lang)}</p>
                <button
                  type="button"
                  className="kd-btn alt"
                  onClick={() => void submitAsk({ answer: "yes", useSession: true })}
                >
                  {d.yesRight}
                </button>
                <button
                  type="button"
                  className="kd-btn alt"
                  onClick={() => {
                    void submitAsk({ answer: "no", useSession: true });
                  }}
                >
                  {d.noChange}
                </button>
              </>
            )}

            {step === "pest" && (
              <>
                <h2 className="kd-h2">{promptText || d.whichPest}</h2>
                {choices.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="kd-btn alt"
                    onClick={() => {
                      setPest(c.id);
                      void submitAsk({ answer: c.id, useSession: true });
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </>
            )}

            {step === "formulation" && (
              <>
                <h2 className="kd-h2">{promptText || d.whichFormulation}</h2>
                <p className="kd-p">{d.matchPacket}</p>
                {choices.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="kd-btn alt"
                    onClick={() => {
                      setFormulation(c.id);
                      void submitAsk({ answer: c.id, useSession: true });
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </>
            )}

            {step === "two" && (
              <>
                <h2 className="kd-h2">{d.mixingNotChecked}</h2>
                <p className="kd-p">{d.mixingDesc}</p>
                {choices.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="kd-btn alt"
                    onClick={() => {
                      setQuestion(`${cropLabel(crop, lang)} ${c.label}`);
                      void submitAsk({ text: c.label });
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </>
            )}

            {step === "photo" && (
              <>
                <h2 className="kd-h2">{d.packetPhoto}</h2>
                <PacketPhoto
                  lang={lang}
                  onPick={(c) => {
                    const text = [c.ingredient, c.formulation].filter(Boolean).join(" ");
                    setQuestion(text);
                    setSessionId(null);
                    void submitAsk({ text });
                  }}
                />
                <button
                  type="button"
                  className="kd-btn"
                  onClick={() => setStep("type")}
                >
                  <ArrowRightIcon />
                  {d.skip}
                </button>
              </>
            )}

            {step === "checking" && (
              <div aria-busy="true">
                <div style={{ marginBottom: 12 }}>
                  <span className="kd-spinner" />
                </div>
                <h2 className="kd-h2">{d.checking}</h2>
                <p className="kd-p">
                  {[cropLabel(crop, lang), pest ? pestLabel(pest, lang) : null, formulation]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <button
                  type="button"
                  className="kd-btn alt"
                  onClick={() => {
                    abortRef.current?.abort();
                    setStep("type");
                  }}
                >
                  {d.cancel}
                </button>
              </div>
            )}
          </section>

          {step !== "checking" && step !== "photo" && (
            <button type="button" className="kd-btn alt" onClick={resetAll}>
              <RotateCcwIcon size={18} />
              {d.startAgain}
            </button>
          )}
        </div>
      )}

      {step === "verdict" && verdict && (
        <div>
          <div className="kd-ask-verdict-mobile-head">
            <span className="kd-eyebrow">
              {verdict.is_sample
                ? "SAMPLE ONLY　 /　 NO REAL PRODUCT"
                : `${cropLabel(verdict.crop, lang)}　 /　 ${langDisplayName(lang)}`}
            </span>
            <h1 className="kd-h1">{d.labelResult}</h1>
          </div>
          {savedOn && (
            <div className="kd-info-box" role="status">
              {OUTDATED[lang](formatLongDate(savedOn.slice(0, 10), lang))}
            </div>
          )}
          <VerdictCard
            verdict={verdict}
            lang={lang}
            district={district}
            spokenText={spokenText}
            audioKey={audioKey}
            contacts={contacts}
            coveredCrops={coveredCrops ?? undefined}
            allowLog
            onLogSpray={handleLogFromVerdict}
            onAlreadySprayed={handleLogFromVerdict}
          />
          <button
            type="button"
            className="kd-btn alt kd-ask-verdict-mobile-head"
            style={{ marginTop: 12 }}
            onClick={resetAll}
          >
            <KeyboardIcon size={18} />
            {d.askAnother}
          </button>
        </div>
      )}
    </>
  );

  return (
    <FarmerShell
      active="ask"
      desktopHeaderLeft={`${currentFieldName}　 /　 ${districtLabel(district, lang)}`}
    >
      <div className="kd-ask-grid">
        {/* Desktop-only left context column (Screen 45) */}
        <div className="kd-ask-context-col">
          <span className="kd-eyebrow">
            {verdict?.is_sample ? "SAMPLE ONLY" : d.askEyebrow}
          </span>
          <h1 className="kd-h1">{d.checkTitle}</h1>
          <section className="kd-section" style={{ marginTop: 0 }}>
            <span className="kd-eyebrow">{d.yourQuestion}</span>
            <h2 className="kd-h2">{question || d.askTitle}</h2>
            <div style={{ marginTop: 16 }}>
              <div className="kd-rule-row">
                <span>{d.crop}</span>
                <b>{cropLabel(crop, lang)}</b>
              </div>
              <div className="kd-rule-row">
                <span>Pest</span>
                <b>{pest ? pestLabel(pest, lang) : "—"}</b>
              </div>
              <div className="kd-rule-row">
                <span>Formulation</span>
                <b>
                  {verdict?.ingredient
                    ? [verdict.ingredient, verdict.formulation].filter(Boolean).join(" · ")
                    : formulation || "—"}
                </b>
              </div>
            </div>
            <button
              type="button"
              className="kd-btn alt"
              onClick={() => setStep("type")}
            >
              <PencilIcon size={18} />
              {d.editAnswers}
            </button>
          </section>
          <button type="button" className="kd-btn" onClick={resetAll}>
            <MicIcon size={20} />
            {d.askAnother}
          </button>
        </div>

        {/* Active interactive column (mobile full screen, desktop right column) */}
        <div>{activeContent}</div>
      </div>
    </FarmerShell>
  );
}

export default function AskPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading…</div>}>
      <AskInner />
    </Suspense>
  );
}

