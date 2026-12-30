"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { t } from "@/lib/i18n";
import type { OrgMe } from "@/lib/types";
import { Brand } from "./Brand";
import {
  CopyIcon,
  DashboardIcon,
  LogOutIcon,
  MenuIcon,
  PackageIcon,
  UsersIcon,
  XIcon,
} from "./Icons";
import { SampleRibbon } from "./SampleRibbon";

export function OrgShell({
  org,
  active,
  children,
}: {
  org: OrgMe | null;
  active: "overview" | "lots" | "members";
  children: React.ReactNode;
}) {
  const { lang, role, signOut } = useAuth();
  const d = t(lang);
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const isFpo = org ? org.kind === "fpo" : role === "fpo";

  const onCopyJoinCode = async () => {
    if (!org?.join_code) return;
    try {
      await navigator.clipboard.writeText(org.join_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const onSignOut = async () => {
    await signOut();
    router.push("/");
  };

  const links = (
    <nav aria-label="Organisation navigation">
      <Link
        href="/org"
        className={active === "overview" ? "on" : undefined}
        onClick={() => setMenuOpen(false)}
      >
        <DashboardIcon />
        <span>{d.navOverview}</span>
      </Link>
      <Link
        href="/org/lots"
        className={active === "lots" ? "on" : undefined}
        onClick={() => setMenuOpen(false)}
      >
        <PackageIcon />
        <span>{d.navSharedLots}</span>
      </Link>
      {isFpo && (
        <Link
          href="/org/members"
          className={active === "members" ? "on" : undefined}
          onClick={() => setMenuOpen(false)}
        >
          <UsersIcon />
          <span>{d.navMembers}</span>
        </Link>
      )}
    </nav>
  );

  return (
    <>
      <SampleRibbon />
      <div className="kd-dash">
        {/* Desktop 236px sidebar */}
        <aside className="kd-sidebar kd-desktop-only-sidebar">
          <Brand href="/" />
          {links}
          <div className="kd-side-footer">
            <button
              type="button"
              className="kd-side-item"
              onClick={() => void onSignOut()}
            >
              <LogOutIcon />
              <span>{d.navSignOut}</span>
            </button>
          </div>
        </aside>

        {/* Mobile header (Screen 52) */}
        <header className="kd-org-mobile-header">
          <Brand href="/org" />
          <button
            type="button"
            className="kd-icon-link"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon />
          </button>
        </header>

        {/* Mobile drawer */}
        {menuOpen && (
          <div
            className="kd-org-mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Organisation menu"
            onClick={() => setMenuOpen(false)}
          >
            <div
              className="kd-org-mobile-drawer"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="kd-row" style={{ marginBottom: 32 }}>
                <Brand href="/org" />
                <button
                  type="button"
                  className="kd-icon-link"
                  style={{ color: "#fff" }}
                  aria-label="Close menu"
                  onClick={() => setMenuOpen(false)}
                >
                  <XIcon />
                </button>
              </div>
              <div className="kd-sidebar" style={{ padding: 0, flex: 1 }}>
                {links}
                <div className="kd-side-footer">
                  <button
                    type="button"
                    className="kd-side-item"
                    onClick={() => void onSignOut()}
                  >
                    <LogOutIcon />
                    <span>{d.navSignOut}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="kd-dash-content">
          <div className="kd-dash-topbar">
            <b>
              {org
                ? `${org.name}　 /　 ${
                    org.kind === "fpo" ? "FPO" : "Buyer"
                  }　 ·　 ${org.plan}`
                : "Organisation"}
            </b>
            {org?.join_code && (
              <button
                type="button"
                className="kd-badge mint"
                style={{ border: 0, cursor: "pointer", minHeight: 38 }}
                onClick={() => void onCopyJoinCode()}
              >
                <CopyIcon size={16} />
                <span>
                  {copied
                    ? "Copied"
                    : `${d.joinCode}　${org.join_code}`}
                </span>
              </button>
            )}
          </div>
          {children}
        </div>
      </div>
    </>
  );
}

