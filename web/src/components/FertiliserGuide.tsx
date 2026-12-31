"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { GuidanceItem, Lang } from "@/lib/types";

const TEXT = {
  en: { title: "Fertiliser", for: "For your field", none: "No verified dose yet. Ask your Krishi Vigyan Kendra.", soil: "A soil test can change this dose.", page: "page" },
  mr: { title: "खत", for: "तुमच्या शेतासाठी", none: "तपासलेला डोस अजून नाही. कृषी विज्ञान केंद्राला विचारा.", soil: "माती परीक्षणानुसार डोस बदलू शकतो.", page: "पान" },
  hi: { title: "खाद", for: "आपके खेत के लिए", none: "जाँचा हुआ डोस अभी नहीं है। कृषि विज्ञान केंद्र से पूछें।", soil: "मिट्टी परीक्षण से डोस बदल सकता है।", page: "पृष्ठ" },
} as const;

export function FertiliserGuide({ crop, acres, lang }: { crop: string; acres: number; lang: Lang }) {
  const s = TEXT[lang];
  const [items, setItems] = useState<GuidanceItem[] | null>(null);

  useEffect(() => {
    let live = true;
    api
      .getGuidance(crop, acres)
      .then((res) => live && setItems(res.items))
      .catch(() => live && setItems(null));
    return () => {
      live = false;
    };
  }, [crop, acres]);

  if (!items) return null;
  return (
    <section className="kd-section">
      <h2 className="kd-h2">{s.title}</h2>
      {items.length === 0 ? (
        <p className="kd-p">{s.none}</p>
      ) : (
        <>
          <p className="kd-p">{s.for}</p>
          {items.map((i) => (
            <p className="kd-p" key={i.name}>
              <strong>
                {i.name}: {i.qty_total} {i.unit}
              </strong>
              <br />
              <a href={i.url} target="_blank" rel="noreferrer">
                {i.source_name}, {s.page} {i.page.replace(/^PDF page /, "")}
              </a>
            </p>
          ))}
          <p className="kd-p">{s.soil}</p>
        </>
      )}
    </section>
  );
}
