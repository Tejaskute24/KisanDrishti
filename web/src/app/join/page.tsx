"use client";

import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { FarmerShell } from "@/components/FarmerShell";
import { KeyIcon, UsersIcon } from "@/components/Icons";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { t } from "@/lib/i18n";

export default function JoinOrgPage() {
  const { lang, previewMode } = useAuth();
  const router = useRouter();
  const d = t(lang);

  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [joinedName, setJoinedName] = useState<string | null>(null);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = code.trim();
    if (trimmed.length < 4) {
      setErrorMsg("Enter a valid join code.");
      return;
    }
    setBusy(true);
    try {
      if (previewMode) {
        setJoinedName("Valley FPO");
        setTimeout(() => router.push("/settings"), 900);
        return;
      }
      const res = await api.joinOrg(trimmed);
      setJoinedName(res.name);
      setTimeout(() => router.push("/settings"), 900);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setErrorMsg("That join code was not found. Check with your organisation.");
      } else {
        setErrorMsg(d.errorGeneric);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <FarmerShell active="home">
      <div className="kd-fpo-photo" aria-hidden="true" />
      <span className="kd-eyebrow">{d.membership}</span>
      <h1 className="kd-h1">{d.joinTitle}</h1>

      <form onSubmit={(e) => void handleJoin(e)}>
        <label className="kd-label" htmlFor="join-code-input">
          {d.joinCode}
        </label>
        <div className="kd-input-wrap">
          <input
            id="join-code-input"
            type="text"
            className="kd-input"
            placeholder="DEMO42"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
          <span className="kd-input-icon">
            <KeyIcon size={20} />
          </span>
        </div>

        <p className="kd-p">{d.joinHint}</p>

        {errorMsg && (
          <div className="kd-error-box" role="alert">
            {errorMsg}
          </div>
        )}
        {joinedName && (
          <div className="kd-section kd-surface-box mint" role="status">
            Joined {joinedName}. None of your lots were shared.
          </div>
        )}

        <button type="submit" className="kd-btn" disabled={busy}>
          <UsersIcon />
          <span>{busy ? "Joining…" : d.joinBtn}</span>
        </button>
      </form>
    </FarmerShell>
  );
}

