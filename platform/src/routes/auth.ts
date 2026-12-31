import crypto from "node:crypto";
import { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import {
  generateRandomToken,
  hashPassword,
  hmacToken,
  signAccessToken,
  verifyPassword,
  type UserRole,
} from "../lib/auth.js";
import type { PlatformConfig } from "../lib/config.js";
import { getPool } from "../lib/db.js";
import { asyncHandler } from "../lib/http.js";

const deviceSignupSchema = z
  .object({
    lang: z.enum(["mr", "hi", "en"]).default("mr"),
    district: z.string().min(1).max(100).optional(),
  })
  .strict();

const deviceLoginSchema = z
  .object({
    user_id: z.string().uuid(),
    device_secret: z.string().min(16),
  })
  .strict();

const emailLoginSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(1),
  })
  .strict();

const orgSignupSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(8).max(128),
    join_code: z.string().min(4).max(32),
  })
  .strict();

const refreshSchema = z
  .object({
    refresh_token: z.string().min(16),
  })
  .strict();

export function createAuthRouter(config: PlatformConfig): Router {
  const router = Router();

  const rateLimitedBody = {
    ok: false,
    error: { code: "RATE_LIMITED", message: "Too many requests; please try again later" },
  };
  const deviceSignupLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: rateLimitedBody,
  });
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: rateLimitedBody,
  });
  const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: rateLimitedBody,
  });

  async function issueTokenPair(userId: string, role: UserRole, familyId?: string) {
    const pool = getPool(config);
    const accessToken = await signAccessToken(config, { sub: userId, role });
    const refreshToken = generateRandomToken(32);
    const tokenHash = hmacToken(refreshToken, config.refreshPepper);
    const fam = familyId ?? crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await pool.query(
      `insert into refresh_token (user_id, family_id, token_hash, expires_at)
       values ($1, $2, $3, $4)`,
      [userId, fam, tokenHash, expiresAt.toISOString()]
    );
    return { access_token: accessToken, refresh_token: refreshToken };
  }

  router.post("/device", deviceSignupLimiter, asyncHandler(async (req: Request, res: Response) => {
    const parsed = deviceSignupSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const pool = getPool(config);
    const deviceSecret = generateRandomToken(32);
    const secretHash = hmacToken(deviceSecret, config.refreshPepper);
    const { rows } = await pool.query<{ id: string }>(
      `insert into app_user (role, lang, district, device_secret_hash)
       values ('farmer', $1, $2, $3)
       returning id`,
      [parsed.data.lang, parsed.data.district ?? null, secretHash]
    );
    const userId = rows[0]!.id;
    const tokens = await issueTokenPair(userId, "farmer");
    res.status(201).json({
      ok: true,
      data: { user_id: userId, device_secret: deviceSecret, ...tokens },
    });
  }));

  router.post("/device/login", loginLimiter, asyncHandler(async (req: Request, res: Response) => {
    const parsed = deviceLoginSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const pool = getPool(config);
    const { rows } = await pool.query<{ id: string; role: UserRole; device_secret_hash: string | null }>(
      `select id, role, device_secret_hash from app_user where id = $1`,
      [parsed.data.user_id]
    );
    const user = rows[0];
    if (!user || !user.device_secret_hash) {
      res.status(401).json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Invalid credentials" } });
      return;
    }
    const expected = Buffer.from(user.device_secret_hash, "hex");
    const actual = Buffer.from(hmacToken(parsed.data.device_secret, config.refreshPepper), "hex");
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
      res.status(401).json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Invalid credentials" } });
      return;
    }
    const tokens = await issueTokenPair(user.id, user.role);
    res.json({ ok: true, data: { user_id: user.id, ...tokens } });
  }));

  router.post("/login", loginLimiter, asyncHandler(async (req: Request, res: Response) => {
    const parsed = emailLoginSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const pool = getPool(config);
    const { rows } = await pool.query<{ id: string; role: UserRole; password_hash: string | null }>(
      `select id, role, password_hash from app_user where lower(email) = lower($1)`,
      [parsed.data.email]
    );
    const user = rows[0];
    if (!user || !user.password_hash || !verifyPassword(parsed.data.password, user.password_hash)) {
      res.status(401).json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Invalid credentials" } });
      return;
    }
    const tokens = await issueTokenPair(user.id, user.role);
    res.json({ ok: true, data: { user_id: user.id, role: user.role, ...tokens } });
  }));

  router.post("/org/signup", deviceSignupLimiter, asyncHandler(async (req: Request, res: Response) => {
    const parsed = orgSignupSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const pool = getPool(config);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const orgRes = await client.query<{ id: string; kind: UserRole }>(
        `select id, kind from organisation where join_code = $1`,
        [parsed.data.join_code.trim()]
      );
      const org = orgRes.rows[0];
      if (!org) {
        await client.query("ROLLBACK");
        res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Invalid join code" } });
        return;
      }
      const email = parsed.data.email.trim().toLowerCase();
      const existing = await client.query<{ id: string }>(
        `select id from app_user where lower(email) = $1`,
        [email]
      );
      if (existing.rows[0]) {
        await client.query("ROLLBACK");
        res.status(409).json({ ok: false, error: { code: "CONFLICT", message: "Email already exists" } });
        return;
      }
      const passwordHash = hashPassword(parsed.data.password);
      const userRes = await client.query<{ id: string; role: UserRole }>(
        `insert into app_user (role, email, password_hash) values ($1, $2, $3) returning id, role`,
        [org.kind, email, passwordHash]
      );
      const user = userRes.rows[0]!;
      await client.query(
        `insert into org_member (org_id, user_id) values ($1, $2)`,
        [org.id, user.id]
      );
      await client.query("COMMIT");
      const tokens = await issueTokenPair(user.id, user.role);
      res.status(201).json({ ok: true, data: { user_id: user.id, role: user.role, ...tokens } });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }));

  router.post("/refresh", refreshLimiter, asyncHandler(async (req: Request, res: Response) => {
    const parsed = refreshSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const pool = getPool(config);
    const tokenHash = hmacToken(parsed.data.refresh_token, config.refreshPepper);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query<{
        id: string;
        user_id: string;
        family_id: string;
        expires_at: string;
        used_at: string | null;
        revoked_at: string | null;
        role: UserRole;
      }>(
        `select rt.id, rt.user_id, rt.family_id, rt.expires_at, rt.used_at, rt.revoked_at, u.role
         from refresh_token rt
         join app_user u on u.id = rt.user_id
         where rt.token_hash = $1
         for update`,
        [tokenHash]
      );
      const row = rows[0];
      if (!row || row.revoked_at || new Date(row.expires_at).getTime() < Date.now()) {
        await client.query("ROLLBACK");
        res.status(401).json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Invalid refresh token" } });
        return;
      }
      if (row.used_at) {
        // Reuse detected: revoke entire family
        await client.query(
          `update refresh_token set revoked_at = now() where family_id = $1 and revoked_at is null`,
          [row.family_id]
        );
        await client.query("COMMIT");
        res.status(401).json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Refresh token reused" } });
        return;
      }
      await client.query(`update refresh_token set used_at = now() where id = $1`, [row.id]);
      const accessToken = await signAccessToken(config, { sub: row.user_id, role: row.role });
      const newRefresh = generateRandomToken(32);
      const newHash = hmacToken(newRefresh, config.refreshPepper);
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await client.query(
        `insert into refresh_token (user_id, family_id, token_hash, expires_at)
         values ($1, $2, $3, $4)`,
        [row.user_id, row.family_id, newHash, expiresAt.toISOString()]
      );
      await client.query("COMMIT");
      res.json({ ok: true, data: { access_token: accessToken, refresh_token: newRefresh } });
    } catch {
      await client.query("ROLLBACK");
      res.status(500).json({ ok: false, error: { code: "INTERNAL", message: "Internal server error" } });
    } finally {
      client.release();
    }
  }));

  router.post("/logout", asyncHandler(async (req: Request, res: Response) => {
    const parsed = refreshSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const pool = getPool(config);
    const tokenHash = hmacToken(parsed.data.refresh_token, config.refreshPepper);
    await pool.query(
      `update refresh_token set revoked_at = now() where token_hash = $1 and revoked_at is null`,
      [tokenHash]
    );
    res.json({ ok: true, data: { logged_out: true } });
  }));

  return router;
}
