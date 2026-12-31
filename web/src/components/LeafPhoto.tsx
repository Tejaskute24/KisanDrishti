"use client";

import { useState } from "react";
import { CameraIcon } from "@/components/Icons";
import { api } from "@/lib/api";
import type { LeafResult, Lang } from "@/lib/types";

const CONDITIONS: Record<string, Record<Lang, string>> = {
  Healthy: { en: "Looks healthy", mr: "निरोगी दिसते", hi: "स्वस्थ दिखता है" },
  healthy: { en: "Looks healthy", mr: "निरोगी दिसते", hi: "स्वस्थ दिखता है" },
};

const TEXT = {
  en: {
    title: "Check a leaf photo",
    hint: "One leaf, close up, in daylight.",
    take: "Take or choose a photo",
    reading: "Looking at the leaf…",
    may: "It may be one of these. This is not a diagnosis.",
    notSure: "Not sure from this photo. Show the plant to your KVK.",
    confirm: "Show the plant to your KVK before you buy or spray anything.",
    failed: "The photo could not be sent. Try again.",
  },
  mr: {
    title: "पानाचा फोटो तपासा",
    hint: "एकच पान, जवळून, दिवसा उजेडात.",
    take: "फोटो काढा किंवा निवडा",
    reading: "पान तपासत आहे…",
    may: "यापैकी एक असू शकते. हे पक्के निदान नाही.",
    notSure: "या फोटोवरून खात्री नाही. झाड KVK ला दाखवा.",
    confirm: "काही विकत घेण्याआधी किंवा फवारणीआधी KVK ला झाड दाखवा.",
    failed: "फोटो पाठवता आला नाही. पुन्हा प्रयत्न करा.",
  },
  hi: {
    title: "पत्ते की फोटो जाँचें",
    hint: "एक पत्ता, पास से, दिन की रोशनी में।",
    take: "फोटो लें या चुनें",
    reading: "पत्ता देखा जा रहा है…",
    may: "इनमें से एक हो सकता है। यह पक्का निदान नहीं है।",
    notSure: "इस फोटो से पक्का नहीं कह सकते। पौधा KVK को दिखाएँ।",
    confirm: "कुछ खरीदने या छिड़कने से पहले पौधा KVK को दिखाएँ।",
    failed: "फोटो भेजी नहीं जा सकी। दोबारा कोशिश करें।",
  },
} as const;

export function LeafPhoto({ lang, crop }: { lang: Lang; crop: string }) {
  const s = TEXT[lang];
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<LeafResult | null>(null);
  const [failed, setFailed] = useState(false);

  const check = async (file: File) => {
    setBusy(true);
    setResult(null);
    setFailed(false);
    try {
      setResult(await api.leafPhoto(file, crop));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="kd-section">
      <h2 className="kd-h2">{s.title}</h2>
      <p className="kd-p">{s.hint}</p>
      <label className="kd-btn alt" style={{ cursor: "pointer" }}>
        <CameraIcon />
        {busy ? s.reading : s.take}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          disabled={busy}
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void check(file);
          }}
        />
      </label>
      {failed && (
        <div className="kd-error-box" role="alert">
          {s.failed}
        </div>
      )}
      {result?.state === "not_sure" && (
        <div className="kd-info-box" role="status">
          {s.notSure}
        </div>
      )}
      {result?.state === "candidates" && (
        <div className="kd-info-box" role="status">
          <p className="kd-p">{s.may}</p>
          <ul>
            {result.items.map((item) => (
              <li key={item.condition}>
                {CONDITIONS[item.condition]?.[lang] ?? item.condition.replaceAll("_", " ")}
              </li>
            ))}
          </ul>
          <p className="kd-p">{s.confirm}</p>
        </div>
      )}
    </section>
  );
}
