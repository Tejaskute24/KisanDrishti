"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api, refreshAccessToken } from "./api";
import {
  broadcastAuthChanged,
  clearAllSession,
  clearSessionKeepPrefs,
  getPreviewMode,
  loadSession,
  saveSession,
  setAccessToken,
  setPreviewMode,
} from "./storage";
import type { Lang, Me, UserRole } from "./types";

interface AuthContextValue {
  ready: boolean;
  user: Me | null;
  role: UserRole | null;
  lang: Lang;
  district: string;
  previewMode: boolean;
  setLang: (lang: Lang, persistRemote?: boolean) => Promise<void>;
  setDistrict: (district: string, persistRemote?: boolean) => Promise<void>;
  startFarmerAccount: (lang: Lang, district: string) => Promise<void>;
  signInOrg: (email: string, password: string) => Promise<UserRole>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  enablePreviewMode: (role?: UserRole, lang?: Lang) => void;
  disablePreviewMode: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<Me | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [lang, setLangState] = useState<Lang>("en");
  const [district, setDistrictState] = useState<string>("Nashik");
  const [previewMode, setPreviewModeState] = useState<boolean>(false);

  const hydrate = useCallback(async () => {
    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    const urlPreview = params?.get("preview") === "sample";
    const urlLang = params?.get("lang");
    const pathname =
      typeof window !== "undefined" ? window.location.pathname : "";
    const isOrgRoute = pathname.startsWith("/org");
    const isPreview = urlPreview || getPreviewMode();
    if (urlPreview) setPreviewMode(true);

    const session = await loadSession();
    const initialLang: Lang =
      urlLang === "mr" || urlLang === "hi" || urlLang === "en"
        ? urlLang
        : isOrgRoute
        ? "en"
        : session.lang ?? "mr";
    setLangState(initialLang);
    setDistrictState(session.district || "Nashik");

    if (typeof document !== "undefined") {
      document.documentElement.lang = initialLang;
    }

    if (isPreview) {
      setPreviewModeState(true);
      const previewRole: UserRole =
        (params?.get("role") as UserRole | null) ?? session.role ?? "farmer";
      setRole(previewRole);
      setUser({
        id: "sample-user",
        role: previewRole,
        lang: initialLang,
        district: session.district || "Nashik",
        email: previewRole === "farmer" ? null : "team@example.org",
        created_at: "2026-12-01T00:00:00Z",
      });
      setReady(true);
      return;
    }

    if (session.refresh_token) {
      const token = await refreshAccessToken();
      if (token) {
        try {
          const me = await api.getMe();
          setUser(me);
          setRole(me.role);
          setLangState(me.lang);
          if (me.district) setDistrictState(me.district);
          if (typeof document !== "undefined") {
            document.documentElement.lang = me.lang;
          }
          setReady(true);
          return;
        } catch {
          // fall through to device login attempt
        }
      }
    }

    if (session.user_id && session.device_secret) {
      try {
        const res = await api.deviceLogin(session.user_id, session.device_secret);
        setAccessToken(res.access_token);
        await saveSession({
          ...session,
          refresh_token: res.refresh_token,
          role: "farmer",
        });
        const me = await api.getMe();
        setUser(me);
        setRole(me.role);
        setLangState(me.lang);
        if (me.district) setDistrictState(me.district);
      } catch {
        // leave unauthenticated so user can sign in or retry
      }
    }

    setReady(true);
  }, []);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  useEffect(() => {
    if (typeof window === "undefined" || !("BroadcastChannel" in window)) return;
    const ch = new BroadcastChannel("kd_auth");
    ch.onmessage = () => {
      void loadSession().then((s) => {
        if (!s.refresh_token && !getPreviewMode()) {
          setUser(null);
          setRole(null);
        }
      });
    };
    return () => ch.close();
  }, []);

  const setLang = useCallback(
    async (next: Lang, persistRemote = true) => {
      setLangState(next);
      if (typeof document !== "undefined") {
        document.documentElement.lang = next;
      }
      const cur = await loadSession();
      await saveSession({ ...cur, lang: next });
      if (persistRemote && user && !previewMode) {
        try {
          const updated = await api.patchMe({ lang: next });
          setUser(updated);
        } catch {
          // local preference kept even if offline
        }
      }
    },
    [user, previewMode]
  );

  const setDistrict = useCallback(
    async (next: string, persistRemote = true) => {
      setDistrictState(next);
      const cur = await loadSession();
      await saveSession({ ...cur, district: next });
      if (persistRemote && user && !previewMode) {
        try {
          const updated = await api.patchMe({ district: next });
          setUser(updated);
        } catch {
          // keep local choice
        }
      }
    },
    [user, previewMode]
  );

  const startFarmerAccount = useCallback(
    async (nextLang: Lang, nextDistrict: string) => {
      const res = await api.deviceSignup(nextLang, nextDistrict);
      setAccessToken(res.access_token);
      setPreviewMode(false);
      setPreviewModeState(false);
      await saveSession({
        user_id: res.user_id,
        device_secret: res.device_secret,
        refresh_token: res.refresh_token,
        lang: nextLang,
        district: nextDistrict,
        role: "farmer",
      });
      setLangState(nextLang);
      setDistrictState(nextDistrict);
      setRole("farmer");
      const me = await api.getMe();
      setUser(me);
      broadcastAuthChanged();
    },
    []
  );

  const signInOrg = useCallback(async (email: string, password: string) => {
    const res = await api.emailLogin(email, password);
    setAccessToken(res.access_token);
    setPreviewMode(false);
    setPreviewModeState(false);
    const cur = await loadSession();
    await saveSession({
      ...cur,
      user_id: res.user_id,
      device_secret: null,
      refresh_token: res.refresh_token,
      role: res.role,
    });
    setRole(res.role);
    const me = await api.getMe();
    setUser(me);
    broadcastAuthChanged();
    return res.role;
  }, []);

  const signOut = useCallback(async () => {
    if (previewMode) {
      setPreviewMode(false);
      setPreviewModeState(false);
      setUser(null);
      setRole(null);
      return;
    }
    const cur = await loadSession();
    if (cur.refresh_token) {
      try {
        await api.logout(cur.refresh_token);
      } catch {
        // continue local clear
      }
    }
    await clearSessionKeepPrefs();
    setUser(null);
    setRole(null);
    broadcastAuthChanged();
  }, [previewMode]);

  const deleteAccount = useCallback(async () => {
    if (!previewMode) {
      await api.deleteMe();
    }
    await clearAllSession();
    setPreviewMode(false);
    setPreviewModeState(false);
    setUser(null);
    setRole(null);
    broadcastAuthChanged();
  }, [previewMode]);

  const enablePreviewMode = useCallback(
    (nextRole: UserRole = "fpo", nextLang?: Lang) => {
      const targetLang = nextLang ?? (nextRole === "farmer" ? lang : "en");
      setPreviewMode(true);
      setPreviewModeState(true);
      setRole(nextRole);
      setLangState(targetLang);
      if (typeof document !== "undefined") {
        document.documentElement.lang = targetLang;
      }
      setUser({
        id: "sample-user",
        role: nextRole,
        lang: targetLang,
        district,
        email: nextRole === "farmer" ? null : "team@example.org",
        created_at: "2026-12-01T00:00:00Z",
      });
      void loadSession().then((cur) =>
        saveSession({ ...cur, role: nextRole, lang: targetLang })
      );
    },
    [lang, district]
  );

  const disablePreviewMode = useCallback(() => {
    setPreviewMode(false);
    setPreviewModeState(false);
    setUser(null);
    setRole(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ready,
        user,
        role,
        lang,
        district,
        previewMode,
        setLang,
        setDistrict,
        startFarmerAccount,
        signInOrg,
        signOut,
        deleteAccount,
        enablePreviewMode,
        disablePreviewMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

