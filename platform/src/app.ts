import { pathToFileURL } from "node:url";
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import { getToday, loadConfig } from "./lib/config.js";
import { createAuthRouter } from "./routes/auth.js";
import { createFarmerRouter } from "./routes/farmer.js";
import { createLotsRouter } from "./routes/lots.js";

const config = loadConfig();
export const app = express();

const trustProxyHops = Number.parseInt(process.env.TRUST_PROXY_HOPS ?? "0", 10);
if (Number.isInteger(trustProxyHops) && trustProxyHops > 0) {
  app.set("trust proxy", trustProxyHops);
}

app.use(helmet());
const allowedOrigins = config.webOrigin
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: allowedOrigins.length <= 1 ? (allowedOrigins[0] ?? false) : allowedOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));

export function ok<T>(res: Response, data: T, status = 200): Response {
  return res.status(status).json({ ok: true, data });
}

export function err(res: Response, status: number, code: string, message: string): Response {
  return res.status(status).json({ ok: false, error: { code, message } });
}

app.get("/health", (_req: Request, res: Response) => {
  return ok(res, {
    status: "ok",
    today: getToday(config),
  });
});

app.use("/auth", createAuthRouter(config));
app.use("/", createFarmerRouter(config));
app.use("/", createLotsRouter(config));

app.use((_req: Request, res: Response) => {
  return err(res, 404, "NOT_FOUND", "Route not found");
});

app.use((_error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  return err(res, 500, "INTERNAL", "Internal server error");
});

// pathToFileURL handles Windows drive letters and backslashes.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  app.listen(config.port, () => {
    console.log(`Appsolutely platform listening on port ${config.port}`);
  });
}
