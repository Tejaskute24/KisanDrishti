"use client";

import { useState } from "react";
import { CameraIcon } from "@/components/Icons";
import { api } from "@/lib/api";
import type { Lang, PacketCandidate, PacketResult } from "@/lib/types";

const TEXT = {
  en: {
    hint: "Take a clear photo of the name printed on the packet.",
    take: "Take or choose a photo",
    reading: "Reading the packet…",
    pick: "Is this the name on your packet?",
    blurry: "The photo is blurred. Hold the phone steady and try again.",
    unreadable: "No text could be read. Try again in better light.",
    no_match: "No product from our list was found. Type the name instead.",
    unavailable: "Photo reading is not set up here. Type the name instead.",
  },
  mr: {
    hint: "पाकिटावर छापलेल्या नावाचा स्पष्ट फोटो काढा.",
    take: "फोटो काढा किंवा निवडा",
    reading: "पाकीट वाचत आहे…",
    pick: "तुमच्या पाकिटावर हेच नाव आहे का?",
    blurry: "फोटो धूसर आहे. फोन स्थिर धरून पुन्हा काढा.",
    unreadable: "अक्षरे वाचता आली नाहीत. चांगल्या उजेडात पुन्हा काढा.",
    no_match: "आमच्या यादीतले औषध सापडले नाही. नाव टाइप करा.",
    unavailable: "इथे फोटो वाचन सुरू नाही. नाव टाइप करा.",
  },
  hi: {
    hint: "पैकेट पर छपे नाम की साफ़ फोटो लें।",
    take: "फोटो लें या चुनें",
    reading: "पैकेट पढ़ा जा रहा है…",
    pick: "क्या आपके पैकेट पर यही नाम है?",
    blurry: "फोटो धुंधली है। फ़ोन स्थिर रखकर दोबारा लें।",
    unreadable: "अक्षर पढ़े नहीं जा सके। अच्छी रोशनी में दोबारा लें।",
    no_match: "हमारी सूची की कोई दवा नहीं मिली। नाम टाइप करें।",
    unavailable: "यहाँ फोटो पढ़ना चालू नहीं है। नाम टाइप करें।",
  },
} as const;

export function PacketPhoto({
  lang,
  onPick,
}: {
  lang: Lang;
  onPick: (candidate: PacketCandidate) => void;
}) {
  const s = TEXT[lang];
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PacketResult | null>(null);
  const [failed, setFailed] = useState(false);

  const read = async (file: File) => {
    setBusy(true);
    setResult(null);
    setFailed(false);
    try {
      setResult(await api.packetPhoto(file));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="kd-p">{s.hint}</p>
      <label className="kd-btn" style={{ cursor: "pointer" }}>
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
            if (file) void read(file);
          }}
        />
      </label>
      {failed && (
        <div className="kd-error-box" role="alert">
          {s.unreadable}
        </div>
      )}
      {result?.problem && (
        <div className="kd-info-box" role="status">
          {s[result.problem]}
        </div>
      )}
      {result && result.candidates.length > 0 && (
        <>
          <h2 className="kd-h2">{s.pick}</h2>
          {result.candidates.map((c) => (
            <button
              key={`${c.ingredient}-${c.formulation}`}
              type="button"
              className="kd-btn alt"
              onClick={() => onPick(c)}
            >
              {[c.ingredient, c.formulation].filter(Boolean).join(" · ")}
            </button>
          ))}
        </>
      )}
    </>
  );
}
