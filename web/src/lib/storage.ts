import type { Lang } from "./types";

export interface StoredSession {
  user_id: string | null;
  device_secret: string | null;
  refresh_token: string | null;
  lang: Lang;
  district: string;
  role: "farmer" | "fpo" | "buyer" | null;
}

const DB_NAME = "kisan-drishti-auth";
const STORE_NAME = "kv";
const SESSION_KEY = "session";
const FALLBACK_LS_KEY = "kd_session_v1";

// In-memory access token only (never persisted to storage)
let inMemoryAccessToken: string | null = null;

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export const EMPTY_SESSION: StoredSession = {
  user_id: null,
  device_secret: null,
  refresh_token: null,
  lang: "mr",
  district: "Nashik",
  role: null,
};

export async function loadSession(): Promise<StoredSession> {
  const db = await openDb();
  if (db) {
    try {
      const val = await new Promise<StoredSession | undefined>((resolve) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(SESSION_KEY);
        req.onsuccess = () => resolve(req.result as StoredSession | undefined);
        req.onerror = () => resolve(undefined);
      });
      db.close();
      if (val && typeof val === "object") {
        return { ...EMPTY_SESSION, ...val };
      }
    } catch {
      db.close();
    }
  }
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(FALLBACK_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredSession>;
        return { ...EMPTY_SESSION, ...parsed };
      }
    } catch {
      // ignore
    }
  }
  return { ...EMPTY_SESSION };
}

export async function saveSession(session: StoredSession): Promise<void> {
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        store.put(session, SESSION_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
      db.close();
    } catch {
      db.close();
    }
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(session));
    } catch {
      // ignore
    }
  }
}

export async function clearSessionKeepPrefs(): Promise<StoredSession> {
  const cur = await loadSession();
  setAccessToken(null);
  const next: StoredSession = {
    user_id: null,
    device_secret: null,
    refresh_token: null,
    lang: cur.lang,
    district: cur.district,
    role: null,
  };
  await saveSession(next);
  return next;
}

export async function clearAllSession(): Promise<void> {
  setAccessToken(null);
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
      db.close();
    } catch {
      db.close();
    }
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(FALLBACK_LS_KEY);
    } catch {
      // ignore
    }
  }
}

export function broadcastAuthChanged(): void {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) return;
  try {
    const ch = new BroadcastChannel("kd_auth");
    ch.postMessage({ type: "session_updated", at: Date.now() });
    ch.close();
  } catch {
    // ignore
  }
}

export function getPreviewMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem("kd_sample_preview") === "1";
  } catch {
    return false;
  }
}

export function setPreviewMode(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (enabled) window.sessionStorage.setItem("kd_sample_preview", "1");
    else window.sessionStorage.removeItem("kd_sample_preview");
  } catch {
    // ignore
  }
}

