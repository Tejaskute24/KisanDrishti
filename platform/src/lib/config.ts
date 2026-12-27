export interface PlatformConfig {
  port: number;
  databaseUrl: string;
  engineUrl: string;
  internalToken: string;
  jwtPrivateKey: string;
  jwtPublicKey: string;
  refreshPepper: string;
  webOrigin: string;
  demoMode: boolean;
  demoToday: string | null;
}

export function loadConfig(): PlatformConfig {
  return {
    port: Number(process.env.PORT ?? "4000"),
    databaseUrl: process.env.DATABASE_URL ?? "",
    engineUrl: (process.env.ENGINE_URL ?? "http://localhost:8000").replace(/\/$/, ""),
    internalToken: process.env.INTERNAL_TOKEN ?? "",
    jwtPrivateKey: process.env.JWT_PRIVATE_KEY ?? "",
    jwtPublicKey: process.env.JWT_PUBLIC_KEY ?? "",
    refreshPepper: process.env.REFRESH_PEPPER ?? "",
    webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:3000",
    demoMode: (process.env.DEMO_MODE ?? "false").toLowerCase() === "true",
    demoToday: process.env.DEMO_TODAY || null,
  };
}

export function getToday(config: PlatformConfig): string {
  if (config.demoMode && config.demoToday) {
    return config.demoToday;
  }
  const now = new Date();
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
