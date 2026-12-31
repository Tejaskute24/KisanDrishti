"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import { Brand } from "@/components/Brand";
import { ArrowRightIcon } from "@/components/Icons";
import { PouchScene } from "@/components/PouchScene";
import { useAuth } from "@/lib/auth-context";

const DEMO_CHECKS = [
  {
    key: "A",
    question: "Is sample A registered for onion?",
    eyebrow: "Sample A · Onion",
    title: "Registered for this crop",
    body: "The crop and pest match this sample entry. Check the exact formulation on your packet.",
    borderColor: "#20552c",
    href: "/ask?preview=sample&sample=A",
  },
  {
    key: "B",
    question: "Is sample B banned?",
    eyebrow: "Sample B · Onion",
    title: "Stop · Do not spray",
    body: "This example appears on the ban list.",
    borderColor: "#8e1b14",
    href: "/ask?preview=sample&sample=B",
  },
  {
    key: "E",
    question: "Can you verify sample E?",
    eyebrow: "Sample E · Onion",
    title: "? We could not verify this",
    body: "No matching formulation was found. The waiting period is unknown.",
    borderColor: "#535b59",
    href: "/ask?preview=sample&sample=E",
  },
] as const;

export default function MobileLanding() {
  const [selected, setSelected] = useState(0);
  const lineFillRef = useRef<HTMLDivElement | null>(null);
  const { setLang, enablePreviewMode } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const next = Math.min(100, Math.max(24, 24 + window.scrollY * 0.15));
        if (lineFillRef.current) {
          lineFillRef.current.style.width = `${next}%`;
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const current = DEMO_CHECKS[selected];

  const handleLangFooter = async (code: "mr" | "hi" | "en") => {
    await setLang(code, false);
    router.push(`/sign-in?tab=farmer&lang=${code}`);
  };

  const handlePreviewDashboard = () => {
    enablePreviewMode("fpo");
    router.push("/org?preview=sample");
  };

  return (
    <div className="kd-landing">
      <header>
        <Brand href="/" />
        <div className="kd-nav-links">
          <a href="#how">How it works</a>
          <a href="#try">Try a check</a>
          <a href="#org">For organisations</a>
        </div>
        <Link href="/sign-in?tab=org">Sign in →</Link>
      </header>

      <main>
        <section className="kd-hero2" aria-label="Introduction">
          <div>
            <span className="kd-eyebrow">MAHARASHTRA　 /　 FIELD GUIDE</span>
            <h1>
              Check before
              <br />
              <i>you spray.</i>
            </h1>
            <p>
              Ask in Marathi, Hindi or English. Check the verified list for your
              crop and see when you can harvest.
            </p>
            <div className="kd-actions">
              <Link className="kd-cta" href="/sign-in?tab=farmer">
                <span>Start as a farmer</span>
                <ArrowRightIcon />
              </Link>
              <Link href="/sign-in?tab=org">FPO or buyer sign in</Link>
            </div>
          </div>

          <PouchScene />
        </section>

        <div className="kd-horizon">
          <div className="kd-row">
            <b>24 Dec · Spray</b>
            <span className="kd-eyebrow">Sample harvest line</span>
            <b>14 Jan · Wait ends</b>
          </div>
          <div className="kd-line">
            <div ref={lineFillRef} className="kd-line-fill" style={{ width: "24%" }} />
          </div>
        </div>

        <section id="how" className="kd-story">
          <span className="kd-eyebrow">In the field</span>
          <h2>From the first question to harvest.</h2>
          <div className="kd-steps">
            <span>
              <b>01</b>Ask
            </span>
            <span>
              <b>02</b>Check
            </span>
            <span>
              <b>03</b>Log
            </span>
            <span>
              <b>04</b>Harvest
            </span>
          </div>
        </section>

        <section className="kd-spread kd-try" id="try">
          <div>
            <span className="kd-eyebrow">Interactive example · Sample data</span>
            <h2>Check a label</h2>
            {DEMO_CHECKS.map((item, idx) => (
              <button
                key={item.key}
                type="button"
                className={`kd-try-btn${selected === idx ? " current" : ""}`}
                onClick={() => setSelected(idx)}
                aria-pressed={selected === idx}
              >
                <span>{item.question}</span>
                <ArrowRightIcon />
              </button>
            ))}
          </div>
          <div
            className="kd-answer"
            style={{ borderColor: current.borderColor }}
            aria-live="polite"
          >
            <span className="kd-eyebrow">{current.eyebrow}</span>
            <h3>{current.title}</h3>
            <p>{current.body}</p>
            <Link href={current.href}>View sample result →</Link>
          </div>
        </section>

        <section className="kd-spread" id="org">
          <img
            src="/assets/org.jpg"
            alt="Farmers checking a ledger at an onion collection shed"
          />
          <div>
            <span className="kd-eyebrow">For FPOs and buyers</span>
            <h2>
              Your record.
              <br />
              Your choice.
            </h2>
            <p>
              Share a lot’s spray history with a buyer or FPO you choose.
              Withdraw access whenever you want.
            </p>
            <button
              type="button"
              className="kd-cta"
              style={{ border: 0, cursor: "pointer" }}
              onClick={handlePreviewDashboard}
            >
              Preview the dashboard →
            </button>
          </div>
        </section>

        <section className="kd-spread kd-try">
          <div>
            <h2>Where the answers come from</h2>
            <p>
              Verified uses cover onion and soybean only. Ban checks can apply
              to other crops.
            </p>
          </div>
          <div>
            <div className="kd-rule-row">
              <span>CIB&amp;RC lists</span>
              <b>Dated label entries</b>
            </div>
            <div className="kd-rule-row">
              <span>MPKV</span>
              <b>District bulletins</b>
            </div>
            <div className="kd-rule-row">
              <span>KVK</span>
              <b>Local advice</b>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <Brand href="/" />
        <a
          href="#mr"
          onClick={(e) => {
            e.preventDefault();
            void handleLangFooter("mr");
          }}
        >
          मराठी
        </a>
        <a
          href="#hi"
          onClick={(e) => {
            e.preventDefault();
            void handleLangFooter("hi");
          }}
        >
          हिंदी
        </a>
        <a
          href="#en"
          onClick={(e) => {
            e.preventDefault();
            void handleLangFooter("en");
          }}
        >
          English
        </a>
        <Link href="/help">KVK help →</Link>
      </footer>
    </div>
  );
}
