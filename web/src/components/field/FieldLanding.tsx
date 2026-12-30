"use client";

import React, { useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/types";
import "./cinema.css";

interface StoryHandle {
  ready?: Promise<void>;
  seek: (q: number) => void;
  dispose: () => void;
}

interface FieldLandingProps {
  mobile: React.ReactNode;
  onFarmer?: () => void;
  onOrganisation?: () => void;
  onLanguage?: (lang: Lang) => void;
  onHelp?: () => void;
  onReady?: () => void;
  lang?: Lang;
  assetBase?: string;
}

export default function FieldLanding({
  mobile,
  onFarmer,
  onOrganisation,
  onLanguage,
  onHelp,
  onReady,
  lang = "en",
  assetBase = "/kd-field",
}: FieldLandingProps) {
  const [desktop, setDesktop] = useState<boolean | null>(null);
  const host = useRef<HTMLDivElement | null>(null);
  const actions = useRef({ onFarmer, onOrganisation, onLanguage, onHelp, onReady });
  const live = Boolean(onFarmer && onOrganisation);

  useEffect(() => {
    actions.current = { onFarmer, onOrganisation, onLanguage, onHelp, onReady };
  }, [onFarmer, onOrganisation, onLanguage, onHelp, onReady]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 960px)");
    const resize = () => setDesktop(media.matches);
    resize();
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);

  useEffect(() => {
    if (desktop !== true) return;
    let cancelled = false;
    let story: StoryHandle | null = null;

    async function load() {
      // Dynamic import ensures mobile/short viewports never download the desktop field module or Three.js.
      const { mountStory } = await import("./story.js");
      if (cancelled) return;
      const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      const lite =
        Boolean(conn?.saveData) ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const T = lite ? null : await import("three").catch(() => null);
      if (cancelled || !host.current) return;
      const url = (n: string) => `${assetBase}/${n}.jpg`;
      story = mountStory(host.current, {
        T,
        url,
        lang,
        onFarmer: live ? () => actions.current.onFarmer?.() : undefined,
        onOrganisation: live ? () => actions.current.onOrganisation?.() : undefined,
        onLanguage: (code: Lang) => actions.current.onLanguage?.(code),
        onHelp: () => actions.current.onHelp?.(),
      }) as StoryHandle;
      story.ready?.then(() => {
        if (!cancelled) actions.current.onReady?.();
      });
    }

    load().catch((e) => {
      console.error("Field tour unavailable", e);
      if (!cancelled) setDesktop(false);
    });

    return () => {
      cancelled = true;
      story?.dispose();
    };
  }, [desktop, assetBase, live, lang]);

  if (desktop === false) return <>{mobile}</>;

  return (
    <div key="desktop-field" ref={host} className="kf" lang="en" style={{ minHeight: "100vh" }}>
      <div style={{ padding: "18vh 7vw" }}>
        <h1>
          Check before
          <br />
          <i>you spray.</i>
        </h1>
        <p style={{ marginTop: "1em" }}>Ask in Marathi, Hindi or English.</p>
      </div>
    </div>
  );
}
