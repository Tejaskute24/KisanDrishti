"use client";

import React from "react";
import { useAuth } from "@/lib/auth-context";

export function SampleRibbon({ label }: { label?: string }) {
  const { previewMode, disablePreviewMode } = useAuth();
  if (!previewMode) return null;
  return (
    <div className="kd-sample-ribbon" role="status">
      <span>{label ?? "Sample data · Preview mode"}</span>
      <button
        type="button"
        onClick={() => {
          disablePreviewMode();
          window.location.href = "/sign-in";
        }}
      >
        Exit
      </button>
    </div>
  );
}
