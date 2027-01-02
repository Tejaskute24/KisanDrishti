import {
  broadcastAuthChanged,
  clearSessionKeepPrefs,
  getAccessToken,
  loadSession,
  saveSession,
  setAccessToken,
} from "./storage";
import type {
  AlertItem,
  ApiEnvelope,
  ApiErrorEnvelope,
  AskResponse,
  FieldItem,
  HelpContact,
  Lang,
  GuidanceItem,
  LotItem,
  PacketResult,
  Me,
  Membership,
  LeafResult,
  NoticeItem,
  RegistryOptions,
  OrgLotDetail,
  OrgLotItem,
  OrgMe,
  OrgMember,
  OrgSummary,
  SprayLogResponse,
  UserRole,
  Verdict,
} from "./types";

const PLATFORM_URL = (
  process.env.NEXT_PUBLIC_PLATFORM_URL ?? "http://localhost:4000"
).replace(/\/$/, "");

const ENGINE_URL = (
  process.env.NEXT_PUBLIC_ENGINE_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

export class ApiError extends Error {
  code: ApiErrorEnvelope["error"]["code"];
  status: number;

  constructor(
    status: number,
    code: ApiErrorEnvelope["error"]["code"],
    message: string
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

let inFlightRefresh: Promise<string | null> | null = null;

async function doRefreshLocked(): Promise<string | null> {
  const session = await loadSession();
  if (!session.refresh_token) return null;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const res = await fetch(`${PLATFORM_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      if (res.status === 401) {
        await clearSessionKeepPrefs();
        broadcastAuthChanged();
      }
      return null;
    }
    const json = (await res.json()) as ApiEnvelope<{
      access_token: string;
      refresh_token: string;
    }>;
    if (!json.ok) return null;
    setAccessToken(json.data.access_token);
    await saveSession({
      ...session,
      refresh_token: json.data.refresh_token,
    });
    broadcastAuthChanged();
    return json.data.access_token;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function refreshAccessToken(): Promise<string | null> {
  if (inFlightRefresh) return inFlightRefresh;
  const run = async (): Promise<string | null> => {
    if (typeof navigator !== "undefined" && navigator.locks?.request) {
      return navigator.locks.request("kd_token_refresh", async () => {
        return doRefreshLocked();
      });
    }
    return doRefreshLocked();
  };
  inFlightRefresh = run().finally(() => {
    inFlightRefresh = null;
  });
  return inFlightRefresh;
}

async function request<T>(
  baseUrl: string,
  path: string,
  options: RequestInit & { auth?: boolean; timeoutMs?: number } = {}
): Promise<T> {
  const { auth = true, timeoutMs = 45000, ...init } = options;
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body && typeof init.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  let token = getAccessToken();
  if (auth && !token) {
    token = await refreshAccessToken();
  }
  if (auth && token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (init.signal) {
    init.signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  const exec = async (reqHeaders: Headers): Promise<Response> =>
    fetch(`${baseUrl}${path}`, {
      ...init,
      headers: reqHeaders,
      signal: controller.signal,
    });

  try {
    let res = await exec(headers);
    if (res.status === 401 && auth) {
      const renewed = await refreshAccessToken();
      if (renewed) {
        headers.set("Authorization", `Bearer ${renewed}`);
        res = await exec(headers);
      }
    }
    clearTimeout(timer);

    const text = await res.text();
    let body: ApiEnvelope<T> | ApiErrorEnvelope | null = null;
    try {
      body = text ? (JSON.parse(text) as ApiEnvelope<T> | ApiErrorEnvelope) : null;
    } catch {
      body = null;
    }

    if (!res.ok || !body || body.ok === false) {
      const errObj = body && body.ok === false ? body.error : null;
      const code =
        errObj?.code ??
        (res.status === 429
          ? "RATE_LIMITED"
          : res.status === 401
          ? "UNAUTHENTICATED"
          : res.status === 403
          ? "FORBIDDEN"
          : res.status === 404
          ? "NOT_FOUND"
          : "INTERNAL");
      const message = errObj?.message ?? `Request failed (${res.status})`;
      throw new ApiError(res.status, code, message);
    }

    return body.data;
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new ApiError(0, "UPSTREAM_TIMEOUT", "Request timed out");
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      throw new ApiError(0, "OFFLINE", "You appear to be offline");
    }
    throw new ApiError(0, "NETWORK", "Could not reach the service");
  }
}

export const api = {
  // Auth
  deviceSignup: (lang: Lang, district: string) =>
    request<{
      user_id: string;
      device_secret: string;
      access_token: string;
      refresh_token: string;
    }>(PLATFORM_URL, "/auth/device", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ lang, district }),
    }),

  deviceLogin: (user_id: string, device_secret: string) =>
    request<{
      user_id: string;
      access_token: string;
      refresh_token: string;
    }>(PLATFORM_URL, "/auth/device/login", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ user_id, device_secret }),
    }),

  emailLogin: (email: string, password: string) =>
    request<{
      user_id: string;
      role: UserRole;
      access_token: string;
      refresh_token: string;
    }>(PLATFORM_URL, "/auth/login", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ email, password }),
    }),

  logout: (refresh_token: string) =>
    request<{ logged_out: boolean }>(PLATFORM_URL, "/auth/logout", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ refresh_token }),
    }),

  getMe: () => request<Me>(PLATFORM_URL, "/me"),
  patchMe: (patch: { lang?: Lang; district?: string }) =>
    request<Me>(PLATFORM_URL, "/me", {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteMe: () =>
    request<{ deleted: boolean }>(PLATFORM_URL, "/me", { method: "DELETE" }),

  // Farmer fields, seasons & spray logs
  getFields: () => request<FieldItem[]>(PLATFORM_URL, "/fields"),
  createField: (name: string, area_acres: number) =>
    request<FieldItem>(PLATFORM_URL, "/fields", {
      method: "POST",
      body: JSON.stringify({ name, area_acres }),
    }),
  startSeason: (fieldId: string, crop: string, started_on?: string) =>
    request<{ id: string; field_id: string; crop: string; started_on: string }>(
      PLATFORM_URL,
      `/fields/${fieldId}/seasons`,
      {
        method: "POST",
        body: JSON.stringify({ crop, ...(started_on ? { started_on } : {}) }),
      }
    ),
  getSprayLog: (seasonId: string) =>
    request<SprayLogResponse>(
      PLATFORM_URL,
      `/log?season_id=${encodeURIComponent(seasonId)}`
    ),
  logSpray: (payload: {
    season_id: string;
    verdict_id: string;
    sprayed_on: string;
    client_key: string;
  }) =>
    request<SprayLogResponse & { entry: unknown }>(PLATFORM_URL, "/log", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  correctSpray: (sprayId: string) =>
    request<SprayLogResponse & { entry: unknown }>(
      PLATFORM_URL,
      `/log/${sprayId}/correct`,
      { method: "POST" }
    ),

  // Alerts & Help
  getAlerts: () =>
    request<{ alerts: AlertItem[]; notices: NoticeItem[] }>(PLATFORM_URL, "/alerts"),
  getHelp: () => request<HelpContact[]>(PLATFORM_URL, "/help"),

  // Lots & Memberships
  getLots: () => request<LotItem[]>(PLATFORM_URL, "/lots"),
  createLot: (season_id: string, quantity_kg: number) =>
    request<LotItem>(PLATFORM_URL, "/lots", {
      method: "POST",
      body: JSON.stringify({ season_id, quantity_kg }),
    }),
  shareLot: (lotId: string, org_id: string) =>
    request<{ lot_id: string; org_id: string; shared: boolean }>(
      PLATFORM_URL,
      `/lots/${lotId}/share`,
      {
        method: "POST",
        body: JSON.stringify({ org_id }),
      }
    ),
  revokeLotShare: (lotId: string, orgId: string) =>
    request<{ lot_id: string; org_id: string; revoked: boolean }>(
      PLATFORM_URL,
      `/lots/${lotId}/share/${orgId}`,
      { method: "DELETE" }
    ),
  getMemberships: () => request<Membership[]>(PLATFORM_URL, "/memberships"),
  joinOrg: (join_code: string) =>
    request<{ org_id: string; name: string; kind: string }>(
      PLATFORM_URL,
      "/memberships",
      {
        method: "POST",
        body: JSON.stringify({ join_code }),
      }
    ),

  // Org workspace
  getOrgMe: () => request<OrgMe>(PLATFORM_URL, "/org/me"),
  getOrgSummary: () => request<OrgSummary>(PLATFORM_URL, "/org/summary"),
  getOrgLots: () => request<OrgLotItem[]>(PLATFORM_URL, "/org/lots"),
  getOrgLotDetail: (lotId: string) =>
    request<OrgLotDetail>(PLATFORM_URL, `/org/lots/${lotId}`),
  getOrgMembers: () => request<OrgMember[]>(PLATFORM_URL, "/org/members"),

  // Engine
  getGuidance: (crop: string, acres: number) =>
    request<{ found: boolean; items: GuidanceItem[] }>(
      ENGINE_URL,
      `/guidance?crop=${encodeURIComponent(crop)}&acres=${acres}`
    ),
  askVoice: (wav: Blob, lang: Lang, season_id?: string, crop?: string) => {
    const form = new FormData();
    form.append("audio", wav, "question.wav");
    form.append("lang", lang);
    if (season_id) form.append("season_id", season_id);
    if (crop) form.append("crop", crop);
    return request<AskResponse>(ENGINE_URL, "/ask/audio", {
      method: "POST",
      body: form,
      timeoutMs: 45000,
    });
  },
  packetPhoto: (image: Blob) => {
    const form = new FormData();
    form.append("image", image, "packet.jpg");
    return request<PacketResult>(ENGINE_URL, "/photo/packet", {
      method: "POST",
      body: form,
      timeoutMs: 60000,
    });
  },
  leafPhoto: (image: Blob, crop: string) => {
    const form = new FormData();
    form.append("image", image, "leaf.jpg");
    form.append("crop", crop);
    return request<LeafResult>(ENGINE_URL, "/photo/crop", {
      method: "POST",
      body: form,
      timeoutMs: 60000,
    });
  },
  /** Pre generated answer audio. Null when it cannot be fetched. */
  audio: async (key: string): Promise<Blob | null> => {
    const token = getAccessToken() ?? (await refreshAccessToken());
    const res = await fetch(`${ENGINE_URL}/audio/${encodeURIComponent(key)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return res.ok ? res.blob() : null;
  },
  ask: (
    payload: {
      text?: string;
      lang: Lang;
      season_id?: string;
      crop?: string;
      pest?: string;
      formulation?: string;
      session_id?: string;
      answer?: string;
    },
    signal?: AbortSignal
  ) =>
    request<AskResponse>(ENGINE_URL, "/ask", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),

  registryCoverage: (signal?: AbortSignal) =>
    request<{ crops: string[]; as_on: string | null }>(
      ENGINE_URL,
      "/registry/coverage",
      { signal }
    ),

  registryOptions: (
    params: { crop: string; product: string; lang: Lang },
    signal?: AbortSignal
  ) => {
    const qs = new URLSearchParams({
      crop: params.crop,
      product: params.product,
      lang: params.lang,
    });
    return request<RegistryOptions>(
      ENGINE_URL,
      `/registry/options?${qs.toString()}`,
      { signal }
    );
  },

  quickCheck: (
    params: {
      crop: string;
      product: string;
      pest?: string;
      formulation?: string;
      lang: Lang;
    },
    signal?: AbortSignal
  ) => {
    const qs = new URLSearchParams({
      crop: params.crop,
      product: params.product,
      lang: params.lang,
    });
    if (params.pest) qs.set("pest", params.pest);
    if (params.formulation) qs.set("formulation", params.formulation);
    return request<Verdict>(ENGINE_URL, `/registry/check?${qs.toString()}`, {
      signal,
    });
  },
};

