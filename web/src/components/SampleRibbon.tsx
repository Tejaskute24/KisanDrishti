"use client";

import { useRouter } from "next/navigation";
import React from "react";
import { useAuth } from "@/lib/auth-context";

export function SampleRibbon({ label }: { label?: string }) {
  const router = useRouter();
  const { previewMode, disablePreviewMode } = useAuth();
  if (!previewMode) return null;
  return (
    <div className="kd-sample-ribbon" role="status">
      <span>{label ?? "Sample data · Preview mode"}</span>
      <button
        type="button"
        onClick={() => {
          disablePreviewMode();
          router.push("/sign-in");
        }}
      >
        Exit
      </button>
    </div>
  );
}
