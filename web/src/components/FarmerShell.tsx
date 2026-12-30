"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React from "react";
import { useAuth } from "@/lib/auth-context";
import { districtLabel, langDisplayName } from "@/lib/districts";
import { t } from "@/lib/i18n";
import { Brand } from "./Brand";
import {
  BellIcon,
  HomeIcon,
  LogOutIcon,
  MicIcon,
  PackageIcon,
  PhoneIcon,
  ScanIcon,
  SettingsIcon,
  SproutIcon,
} from "./Icons";
import { SampleRibbon } from "./SampleRibbon";

export function FarmerShell({
  children,
  active,
  homeMode = false,
  desktopHeaderLeft,
}: {
  children: React.ReactNode;
  active: "home" | "ask" | "quick-check" | "fields" | "lots" | "help";
  homeMode?: boolean;
  desktopSidebar?: boolean;
  desktopHeaderLeft?: string;
}) {
  const { lang, district, signOut } = useAuth();
  const d = t(lang);
  const router = useRouter();
  const pathname = usePathname();

  const onSignOut = async () => {
    await signOut();
    router.push("/");
  };

  const navItems: Array<{
    key: typeof active;
    href: string;
    label: string;
    icon: React.ReactNode;
  }> = [
    { key: "home", href: "/home", label: d.navHome, icon: <HomeIcon /> },
    { key: "ask", href: "/ask", label: d.navAsk, icon: <MicIcon /> },
    {
      key: "quick-check",
      href: "/quick-check",
      label: d.navQuickCheck,
      icon: <ScanIcon />,
    },
    { key: "fields", href: "/fields", label: d.navFields, icon: <SproutIcon /> },
    { key: "lots", href: "/lots", label: d.navLots, icon: <PackageIcon /> },
    { key: "help", href: "/help", label: d.navKvk, icon: <PhoneIcon /> },
  ];

  const mobileNavItems = [
    { key: "home", href: "/home", label: d.navHome, icon: <HomeIcon /> },
    { key: "ask", href: "/ask", label: d.navAsk, icon: <MicIcon />, ask: true },
    { key: "fields", href: "/fields", label: d.navFields, icon: <SproutIcon /> },
    { key: "lots", href: "/lots", label: d.navLots, icon: <PackageIcon /> },
  ];

  const headerContext =
    desktopHeaderLeft ?? districtLabel(district, lang);

  return (
    <div className="kd-farmer-shell">
      <SampleRibbon />

      <div className="kd-farmer-frame">
        {/* Desktop 236px sidebar (>= 960px only) */}
        <aside className="kd-sidebar kd-farmer-sidebar">
          <Brand href="/" />
          <nav aria-label="Primary navigation">
            {navItems.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className={active === item.key ? "on" : undefined}
                aria-current={active === item.key ? "page" : undefined}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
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

        {/* Right workspace column on desktop, full column on mobile */}
        <div className="kd-farmer-workspace">
          {/* Mobile Header (< 960px only) */}
          <header className="kd-mobile-header">
            <Brand href="/home" />
            <div className="kd-flex" style={{ gap: 2 }}>
              <Link
                href="/alerts"
                className="kd-icon-link"
                aria-label={d.alerts}
                aria-current={pathname === "/alerts" ? "page" : undefined}
              >
                <BellIcon />
              </Link>
              <Link
                href="/settings"
                className="kd-icon-link"
                aria-label={d.settings}
                aria-current={pathname === "/settings" ? "page" : undefined}
              >
                <SettingsIcon />
              </Link>
            </div>
          </header>

          {/* Desktop Topbar (>= 960px only) */}
          <header className="kd-farmer-topbar">
            <b>{headerContext}</b>
            <div className="kd-flex" style={{ gap: 14 }}>
              <Link
                href="/alerts"
                className="kd-icon-link"
                aria-label={d.alerts}
                aria-current={pathname === "/alerts" ? "page" : undefined}
              >
                <BellIcon />
              </Link>
              <Link
                href="/settings"
                style={{ textDecoration: "none", fontWeight: 700 }}
              >
                {langDisplayName(lang)}
              </Link>
              <Link
                href="/settings"
                className="kd-icon-link"
                aria-label={d.settings}
                aria-current={pathname === "/settings" ? "page" : undefined}
              >
                <SettingsIcon />
              </Link>
            </div>
          </header>

          <main className={`kd-farmer-main${homeMode ? " home-main" : ""}`}>
            <div className={`kd-farmer-inner${homeMode ? " home-inner" : ""}`}>
              {children}
            </div>
          </main>

          {/* Mobile Bottom Nav (< 960px only) */}
          <nav className="kd-bottom-nav" aria-label="Bottom navigation">
            {mobileNavItems.map((item) => {
              const isActive =
                active === item.key ||
                (active === "quick-check" && item.key === "ask");
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`${item.ask ? "ask-nav" : ""}${
                    isActive ? " active" : ""
                  }`.trim()}
                  aria-current={isActive ? "page" : undefined}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}
