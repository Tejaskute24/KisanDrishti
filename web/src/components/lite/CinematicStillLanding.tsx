"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";
import type { Lang } from "@/lib/types";
import "./cinematic-still.css";

interface CopySet {
  navHow: string;
  navFpo: string;
  signIn: string;
  eyebrow: string;
  heroLine1: string;
  heroLine2: string;
  heroSub: string;
  startFarmer: string;
  orgSignIn: string;
  timelineTitle: string;
  steps: Array<{ num: string; title: string; desc: string }>;
  storyLine1: string;
  storyLine2: string;
  sampleCta: string;
  orgEyebrow: string;
  orgLine1: string;
  orgLine2: string;
  orgDesc: string;
  sources: string;
  kvkHelp: string;
  liteLabel: string;
  sourcesBody: string;
  offlineText: string;
  retry: string;
  upgrade3D: string;
}

const COPY: Record<Lang, CopySet> = {
  en: {
    navHow: "How it works",
    navFpo: "For FPOs",
    signIn: "Sign in",
    eyebrow: "MAHARASHTRA / FIELD GUIDE",
    heroLine1: "Check before",
    heroLine2: "you spray.",
    heroSub:
      "Check a pesticide label, keep spray records and track the waiting period.",
    startFarmer: "Start as a farmer",
    orgSignIn: "FPO or buyer sign in",
    timelineTitle: "From question to harvest.",
    steps: [
      { num: "01", title: "Ask", desc: "Speak or type." },
      { num: "02", title: "Check", desc: "Match the label." },
      { num: "03", title: "Record", desc: "Log your spray." },
      { num: "04", title: "Harvest", desc: "Track the wait." },
    ],
    storyLine1: "Every field",
    storyLine2: "has a story.",
    sampleCta: "Try a sample check",
    orgEyebrow: "FOR FPOs & BUYERS",
    orgLine1: "Your records.",
    orgLine2: "Your choice.",
    orgDesc: "Choose who sees your lot records. Withdraw access anytime.",
    sources: "Sources",
    kvkHelp: "KVK help",
    liteLabel: "Lightweight view",
    sourcesBody:
      "Verified uses cover onion and soybean only. Ban checks can apply to other crops. Built on CIB&RC lists, MPKV district bulletins and local KVK contacts.",
    offlineText:
      "You appear to be offline. Online label checks and sign-in are unavailable right now.",
    retry: "Retry connection",
    upgrade3D: "View 3D experience",
  },
  mr: {
    navHow: "कसे चालते",
    navFpo: "FPO साठी",
    signIn: "साइन इन",
    eyebrow: "महाराष्ट्र / शेत मार्गदर्शक",
    heroLine1: "फवारणीपूर्वी",
    heroLine2: "तपासून घ्या.",
    heroSub:
      "औषधाचे लेबल तपासा, फवारणी नोंदी ठेवा आणि प्रतीक्षा कालावधी पहा.",
    startFarmer: "शेतकरी म्हणून सुरू करा",
    orgSignIn: "FPO किंवा खरेदीदार साइन इन",
    timelineTitle: "प्रश्नापासून काढणीपर्यंत.",
    steps: [
      { num: "01", title: "विचारा", desc: "बोला किंवा टाइप करा." },
      { num: "02", title: "तपासा", desc: "लेबल जुळवून पहा." },
      { num: "03", title: "नोंदवा", desc: "फवारणीची तारीख लिहा." },
      { num: "04", title: "काढणी", desc: "प्रतीक्षा कालावधी पहा." },
    ],
    storyLine1: "प्रत्येक शेताची",
    storyLine2: "एक कहाणी आहे.",
    sampleCta: "नमुना तपासणी पहा",
    orgEyebrow: "FPO आणि खरेदीदारांसाठी",
    orgLine1: "तुमच्या नोंदी.",
    orgLine2: "तुमची निवड.",
    orgDesc: "तुमचे लॉट कोण पाहू शकते ते तुम्ही ठरवा. कधीही प्रवेश काढून घ्या.",
    sources: "माहिती स्रोत",
    kvkHelp: "KVK मदत",
    liteLabel: "हलकी आवृत्ती",
    sourcesBody:
      "मंजूर वापर सध्या कांदा आणि सोयाबीनसाठीच उपलब्ध आहे. बंदी तपासणी इतर पिकांनाही लागू शकते. CIB&RC यादी, MPKV बुलेटिन आणि KVK संपर्कांवर आधारित.",
    offlineText:
      "सध्या इंटरनेट बंद दिसते. ऑनलाइन तपासणी आणि साइन इन उपलब्ध नाही.",
    retry: "पुन्हा प्रयत्न करा",
    upgrade3D: "3D अनुभव पहा",
  },
  hi: {
    navHow: "यह कैसे काम करता है",
    navFpo: "FPO के लिए",
    signIn: "साइन इन",
    eyebrow: "महाराष्ट्र / खेत मार्गदर्शक",
    heroLine1: "छिड़काव से पहले",
    heroLine2: "जाँच लें.",
    heroSub:
      "कीटनाशक लेबल जाँचें, छिड़काव रिकॉर्ड रखें और प्रतीक्षा अवधि देखें.",
    startFarmer: "किसान के रूप में शुरू करें",
    orgSignIn: "FPO या खरीदार साइन इन",
    timelineTitle: "सवाल से कटाई तक.",
    steps: [
      { num: "01", title: "पूछें", desc: "बोलें या टाइप करें." },
      { num: "02", title: "जाँचें", desc: "लेबल का मिलान करें." },
      { num: "03", title: "दर्ज करें", desc: "छिड़काव लिखें." },
      { num: "04", title: "कटाई", desc: "प्रतीक्षा अवधि देखें." },
    ],
    storyLine1: "हर खेत की",
    storyLine2: "एक कहानी है.",
    sampleCta: "नमूना जाँच देखें",
    orgEyebrow: "FPO और खरीदारों के लिए",
    orgLine1: "आपके रिकॉर्ड.",
    orgLine2: "आपकी पसंद.",
    orgDesc: "चुनें कि आपके लॉट रिकॉर्ड कौन देख सकता है. कभी भी पहुँच वापस लें.",
    sources: "स्रोत",
    kvkHelp: "KVK मदद",
    liteLabel: "हल्का दृश्य",
    sourcesBody:
      "सत्यापित उपयोग केवल प्याज़ और सोयाबीन के लिए हैं. प्रतिबंध जाँच अन्य फ़सलों पर भी लागू हो सकती है. CIB&RC सूचियों, MPKV बुलेटिन और KVK संपर्कों पर आधारित.",
    offlineText:
      "आप अभी ऑफ़लाइन प्रतीत होते हैं. ऑनलाइन जाँच और साइन इन उपलब्ध नहीं है.",
    retry: "पुनः प्रयास करें",
    upgrade3D: "3D अनुभव देखें",
  },
};

function SproutMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3" />
      <path d="M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4" />
      <path d="M5 21h14" />
    </svg>
  );
}

export default function CinematicStillLanding({
  lang = "en",
  offline = false,
  canUpgradeTo3D = false,
  onFarmer,
  onOrganisation,
  onLanguage,
  onRetryConnection,
  onUpgradeTo3D,
}: {
  lang?: Lang;
  offline?: boolean;
  canUpgradeTo3D?: boolean;
  onFarmer: () => void;
  onOrganisation: () => void;
  onLanguage: (code: Lang) => void;
  onRetryConnection?: () => void;
  onUpgradeTo3D?: () => void;
}) {
  const [localLang, setLocalLang] = useState<Lang>(lang);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [heroOk, setHeroOk] = useState(true);
  const [storyOk, setStoryOk] = useState(true);
  const [orgOk, setOrgOk] = useState(true);

  useEffect(() => {
    setLocalLang(lang);
  }, [lang]);

  const activeLang = localLang;
  const c = COPY[activeLang] ?? COPY.en;

  const pickLang = (code: Lang) => {
    setLocalLang(code);
    onLanguage(code);
  };

  return (
    <div className="ksl" lang={activeLang}>
      {offline && (
        <div className="ksl-offline-note" role="status">
          <span>{c.offlineText}</span>
          {onRetryConnection && (
            <button type="button" onClick={onRetryConnection}>
              {c.retry}
            </button>
          )}
        </div>
      )}

      {!offline && canUpgradeTo3D && onUpgradeTo3D && (
        <div className="ksl-upgrade-bar" role="status">
          <span>Connection improved.</span>
          <button type="button" onClick={onUpgradeTo3D}>
            {c.upgrade3D}
          </button>
        </div>
      )}

      {/* SECTION 1 — CINEMATIC HERO */}
      <header className="ksl-hero">
        {heroOk && (
          <img
            className="ksl-hero-img"
            src="/kd-lite/hero-1024.webp"
            srcSet="/kd-lite/hero-640.webp 640w, /kd-lite/hero-1024.webp 1024w, /kd-lite/hero-1600.webp 1440w"
            sizes="100vw"
            width={1440}
            height={900}
            alt="Onion fields in Maharashtra beneath the Sahyadri hills at dawn"
            decoding="sync"
            fetchPriority="high"
            onError={() => setHeroOk(false)}
          />
        )}
        <div className="ksl-hero-scrim" aria-hidden="true" />

        <nav className="ksl-nav" aria-label="Primary">
          <div className="ksl-nav-inner">
            <Link href="/" className="ksl-brand" prefetch={false}>
              <SproutMark />
              <span>Kisan Drishti</span>
            </Link>

            <div className="ksl-nav-center">
              <a href="#how-it-works">{c.navHow}</a>
              <a href="#for-fpos">{c.navFpo}</a>
            </div>

            <div className="ksl-nav-right">
              <div className="ksl-langs" role="group" aria-label="Language">
                <button
                  type="button"
                  aria-pressed={activeLang === "mr"}
                  onClick={() => pickLang("mr")}
                >
                  मराठी
                </button>
                <button
                  type="button"
                  aria-pressed={activeLang === "hi"}
                  onClick={() => pickLang("hi")}
                >
                  हिंदी
                </button>
                <button
                  type="button"
                  aria-pressed={activeLang === "en"}
                  onClick={() => pickLang("en")}
                >
                  EN
                </button>
              </div>
              <a
                href="/sign-in?tab=org"
                className="ksl-signin-btn"
                onClick={(e) => {
                  e.preventDefault();
                  onOrganisation();
                }}
              >
                <span>{c.signIn}</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        </nav>

        <div className="ksl-hero-body">
          <span className="ksl-eyebrow">
            <span className="ksl-eyebrow-rule" aria-hidden="true" />
            <span>{c.eyebrow}</span>
          </span>
          <h1 className="ksl-hero-h1">
            {c.heroLine1}
            <br />
            <i>{c.heroLine2}</i>
          </h1>
          <p className="ksl-hero-sub">{c.heroSub}</p>
          <div className="ksl-hero-actions">
            <button type="button" className="ksl-cta" onClick={onFarmer}>
              <span>{c.startFarmer}</span>
              <span aria-hidden="true">→</span>
            </button>
            <a
              href="/sign-in?tab=org"
              className="ksl-link-cream"
              onClick={(e) => {
                e.preventDefault();
                onOrganisation();
              }}
            >
              {c.orgSignIn}
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* SECTION 2 — FROM QUESTION TO HARVEST */}
        <section id="how-it-works" className="ksl-timeline-section">
          <h2 className="ksl-section-h2">{c.timelineTitle}</h2>
          <div className="ksl-steps-wrap">
            <div className="ksl-steps-line" aria-hidden="true" />
            <ol className="ksl-steps">
              {c.steps.map((s) => (
                <li key={s.num}>
                  <span className="ksl-step-dot" aria-hidden="true" />
                  <div>
                    <div className="ksl-step-head">
                      <span className="ksl-step-num">{s.num}</span>
                      <span className="ksl-step-title">{s.title}</span>
                    </div>
                    <p className="ksl-step-desc">{s.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* SECTION 3 — EVERY FIELD HAS A STORY */}
        <section className="ksl-story">
          {storyOk && (
            <img
              className="ksl-story-img"
              src="/kd-lite/woman-640.webp"
              srcSet="/kd-lite/woman-640.webp 640w, /kd-lite/woman-1280.webp 1280w"
              sizes="100vw"
              width={1280}
              height={720}
              loading="lazy"
              decoding="async"
              alt="Farmer inspecting onion crop leaves in morning light"
              onError={() => setStoryOk(false)}
            />
          )}
          <div className="ksl-story-scrim" aria-hidden="true" />
          <div className="ksl-story-content">
            <h2 className="ksl-story-h2">
              {c.storyLine1}
              <br />
              {c.storyLine2}
            </h2>
            <Link
              href="/ask?preview=sample&sample=A"
              className="ksl-link-cream"
              prefetch={false}
            >
              <span>{c.sampleCta}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>

        {/* SECTION 4 — FPO & BUYER COLLABORATION */}
        <section id="for-fpos" className="ksl-org">
          <div className="ksl-org-photo">
            {orgOk && (
              <img
                src="/kd-lite/org-640.webp"
                srcSet="/kd-lite/org-640.webp 640w, /kd-lite/org-1200.webp 1200w"
                sizes="(max-width: 900px) 100vw, 54vw"
                width={1200}
                height={800}
                loading="lazy"
                decoding="async"
                alt="Farmers checking a spray record ledger at an onion collection shed"
                onError={() => setOrgOk(false)}
              />
            )}
          </div>
          <div className="ksl-org-copy">
            <span className="ksl-org-eyebrow">{c.orgEyebrow}</span>
            <h2 className="ksl-org-h2">
              {c.orgLine1}
              <br />
              {c.orgLine2}
            </h2>
            <p className="ksl-org-desc">{c.orgDesc}</p>
            <a
              href="/sign-in?tab=org"
              className="ksl-link-forest"
              onClick={(e) => {
                e.preventDefault();
                onOrganisation();
              }}
            >
              <span>{c.orgSignIn}</span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </section>
      </main>

      {/* SECTION 5 — FOOTER */}
      <footer className="ksl-footer">
        <div className="ksl-footer-row">
          <Link href="/" className="ksl-brand" prefetch={false}>
            <SproutMark />
            <span>Kisan Drishti</span>
          </Link>

          <div className="ksl-footer-links">
            <button
              type="button"
              aria-expanded={sourcesOpen}
              onClick={() => setSourcesOpen((v) => !v)}
            >
              {c.sources}
            </button>
            <Link href="/help" prefetch={false}>
              {c.kvkHelp}
            </Link>
            <span className="ksl-lite-label">{c.liteLabel}</span>
          </div>
        </div>

        <div className="ksl-mobile-langs" role="group" aria-label="Language">
          <button
            type="button"
            aria-pressed={activeLang === "mr"}
            onClick={() => pickLang("mr")}
          >
            मराठी
          </button>
          <button
            type="button"
            aria-pressed={activeLang === "hi"}
            onClick={() => pickLang("hi")}
          >
            हिंदी
          </button>
          <button
            type="button"
            aria-pressed={activeLang === "en"}
            onClick={() => pickLang("en")}
          >
            EN
          </button>
        </div>

        {sourcesOpen && (
          <div className="ksl-sources-drawer">
            <p style={{ margin: 0, maxWidth: "56ch" }}>{c.sourcesBody}</p>
            <div className="ksl-langs" style={{ display: "inline-flex" }} role="group" aria-label="Language">
              <button type="button" aria-pressed={activeLang === "mr"} onClick={() => pickLang("mr")}>मराठी</button>
              <button type="button" aria-pressed={activeLang === "hi"} onClick={() => pickLang("hi")}>हिंदी</button>
              <button type="button" aria-pressed={activeLang === "en"} onClick={() => pickLang("en")}>EN</button>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}
