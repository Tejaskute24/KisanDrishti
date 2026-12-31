import { Router, type Response } from "express";
import { z } from "zod";
import { getToday, type PlatformConfig } from "../lib/config.js";
import { getPool } from "../lib/db.js";
import { revalidateVerdicts } from "../lib/engine.js";
import { asyncHandler, dateOnlySchema, formatDateOnly, uuidSchema } from "../lib/http.js";
import { requireAuth, requireRole, type AuthenticatedRequest } from "../middleware/auth.js";
import { selectAlerts, type Bulletin } from "../services/alerts.js";
import { computeHarvest } from "../services/harvest.js";

const patchMeSchema = z
  .object({
    lang: z.enum(["mr", "hi", "en"]).optional(),
    district: z.string().min(1).max(100).optional(),
  })
  .strict();

const createFieldSchema = z
  .object({
    name: z.string().min(1).max(100),
    area_acres: z.number().positive().lt(1000),
  })
  .strict();

const createSeasonSchema = z
  .object({
    crop: z.string().min(1).max(60),
    started_on: dateOnlySchema.optional(),
  })
  .strict();

const createLogSchema = z
  .object({
    season_id: z.string().uuid(),
    verdict_id: z.string().uuid(),
    sprayed_on: dateOnlySchema,
    client_key: z.string().uuid(),
  })
  .strict();

const joinMembershipSchema = z
  .object({
    join_code: z.string().min(4).max(32),
  })
  .strict();

export function createFarmerRouter(config: PlatformConfig): Router {
  const router = Router();
  const auth = requireAuth(config);

  router.get("/me", auth, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const pool = getPool(config);
    const { rows } = await pool.query(
      `select id, role, lang, district, email, created_at from app_user where id = $1`,
      [req.user!.id]
    );
    if (!rows[0]) {
      res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "User not found" } });
      return;
    }
    res.json({ ok: true, data: rows[0] });
  }));

  router.patch("/me", auth, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = patchMeSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const pool = getPool(config);
    const { rows } = await pool.query(
      `update app_user
       set lang = coalesce($2, lang),
           district = coalesce($3, district)
       where id = $1
       returning id, role, lang, district, email, created_at`,
      [req.user!.id, parsed.data.lang ?? null, parsed.data.district ?? null]
    );
    res.json({ ok: true, data: rows[0] });
  }));

  router.delete("/me", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const pool = getPool(config);
    await pool.query(`delete from app_user where id = $1`, [req.user!.id]);
    res.json({ ok: true, data: { deleted: true } });
  }));

  router.get("/fields", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const pool = getPool(config);
    const { rows } = await pool.query(
      `select f.id, f.name, f.area_acres,
              cs.id as season_id, cs.crop, cs.started_on::text as started_on
       from field f
       left join crop_season cs on cs.field_id = f.id and cs.closed_on is null
       where f.user_id = $1
       order by f.name`,
      [req.user!.id]
    );
    const data = rows.map((r) => ({
      id: r.id,
      name: r.name,
      area_acres: Number(r.area_acres),
      season: r.season_id
        ? { id: r.season_id, crop: r.crop, started_on: formatDateOnly(r.started_on) }
        : null,
    }));
    res.json({ ok: true, data });
  }));

  router.post("/fields", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = createFieldSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const pool = getPool(config);
    const { rows } = await pool.query(
      `insert into field (user_id, name, area_acres) values ($1, $2, $3)
       returning id, name, area_acres`,
      [req.user!.id, parsed.data.name, parsed.data.area_acres]
    );
    res.status(201).json({
      ok: true,
      data: { ...rows[0], area_acres: Number(rows[0].area_acres), season: null },
    });
  }));

  router.post("/fields/:id/seasons", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (!uuidSchema.safeParse(req.params.id).success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: "Invalid field id" } });
      return;
    }
    const parsed = createSeasonSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const pool = getPool(config);
    const startedOn = parsed.data.started_on ?? getToday(config);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const fieldRes = await client.query(
        `select id from field where id = $1 and user_id = $2`,
        [req.params.id, req.user!.id]
      );
      if (!fieldRes.rows[0]) {
        await client.query("ROLLBACK");
        res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Field not found" } });
        return;
      }
      await client.query(
        `update crop_season set closed_on = $2 where field_id = $1 and closed_on is null`,
        [req.params.id, startedOn]
      );
      const { rows } = await client.query(
        `insert into crop_season (field_id, crop, started_on) values ($1, $2, $3)
         returning id, field_id, crop, started_on::text as started_on, closed_on::text as closed_on`,
        [req.params.id, parsed.data.crop.toLowerCase(), startedOn]
      );
      await client.query("COMMIT");
      res.status(201).json({ ok: true, data: rows[0] });
    } catch {
      await client.query("ROLLBACK");
      res.status(500).json({ ok: false, error: { code: "INTERNAL", message: "Internal server error" } });
    } finally {
      client.release();
    }
  }));

  router.post("/log", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = createLogSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const today = getToday(config);
    if (parsed.data.sprayed_on > today) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: "Spray date cannot be in the future" } });
      return;
    }
    const pool = getPool(config);
    // Idempotency check
    const existing = await pool.query(
      `select id, season_id, verdict_id, sprayed_on::text as sprayed_on, corrected_at from spray_log where user_id = $1 and client_key = $2`,
      [req.user!.id, parsed.data.client_key]
    );
    if (existing.rows[0]) {
      const harvest = await computeSeasonHarvest(pool, config, req.user!.id, existing.rows[0].season_id);
      res.json({ ok: true, data: { entry: existing.rows[0], harvest } });
      return;
    }

    const seasonRes = await pool.query(
      `select cs.id, cs.crop, cs.started_on::text as started_on, cs.closed_on::text as closed_on
       from crop_season cs
       join field f on f.id = cs.field_id
       where cs.id = $1 and f.user_id = $2`,
      [parsed.data.season_id, req.user!.id]
    );
    const season = seasonRes.rows[0];
    if (!season || season.closed_on) {
      res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Open season not found" } });
      return;
    }
    const startedOnStr = formatDateOnly(season.started_on);
    if (startedOnStr && parsed.data.sprayed_on < startedOnStr) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: "Spray date is before season start" } });
      return;
    }

    const verdictRes = await pool.query(
      `select id, crop, status, wait_days from verdict where id = $1 and user_id = $2`,
      [parsed.data.verdict_id, req.user!.id]
    );
    const verdict = verdictRes.rows[0];
    if (!verdict) {
      res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Verdict not found" } });
      return;
    }
    if (String(verdict.crop).toLowerCase() !== String(season.crop).toLowerCase()) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: "Verdict crop does not match season crop" } });
      return;
    }

    const insertRes = await pool.query(
      `insert into spray_log (season_id, user_id, verdict_id, sprayed_on, client_key)
       values ($1, $2, $3, $4, $5)
       on conflict (user_id, client_key) do nothing
       returning id, season_id, verdict_id, sprayed_on::text as sprayed_on, corrected_at`,
      [parsed.data.season_id, req.user!.id, parsed.data.verdict_id, parsed.data.sprayed_on, parsed.data.client_key]
    );
    if (!insertRes.rows[0]) {
      const winner = await pool.query(
        `select id, season_id, verdict_id, sprayed_on::text as sprayed_on, corrected_at
         from spray_log where user_id = $1 and client_key = $2`,
        [req.user!.id, parsed.data.client_key]
      );
      const entry = winner.rows[0];
      const harvest = await computeSeasonHarvest(pool, config, req.user!.id, entry.season_id);
      res.json({ ok: true, data: { entry, harvest } });
      return;
    }
    const harvest = await computeSeasonHarvest(pool, config, req.user!.id, parsed.data.season_id);
    res.status(201).json({ ok: true, data: { entry: insertRes.rows[0], harvest } });
  }));

  router.get("/log", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const seasonId = String(req.query.season_id ?? "");
    if (!z.string().uuid().safeParse(seasonId).success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: "Valid season_id is required" } });
      return;
    }
    const pool = getPool(config);
    const { rows } = await pool.query(
      `select sl.id, sl.sprayed_on::text as sprayed_on, sl.corrected_at, sl.verdict_id,
              v.ingredient, v.formulation, v.pest, v.status, v.wait_days
       from spray_log sl
       join verdict v on v.id = sl.verdict_id
       where sl.season_id = $1 and sl.user_id = $2
       order by sl.sprayed_on desc, sl.created_at desc`,
      [seasonId, req.user!.id]
    );
    const harvest = await computeSeasonHarvest(pool, config, req.user!.id, seasonId);
    res.json({ ok: true, data: { entries: rows, harvest } });
  }));

  router.post("/log/:id/correct", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (!uuidSchema.safeParse(req.params.id).success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: "Invalid spray log id" } });
      return;
    }
    const pool = getPool(config);
    const { rows } = await pool.query(
      `update spray_log set corrected_at = coalesce(corrected_at, now())
       where id = $1 and user_id = $2
       returning id, season_id, sprayed_on::text as sprayed_on, corrected_at`,
      [req.params.id, req.user!.id]
    );
    if (!rows[0]) {
      res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Spray entry not found" } });
      return;
    }
    const harvest = await computeSeasonHarvest(pool, config, req.user!.id, rows[0].season_id);
    res.json({ ok: true, data: { entry: rows[0], harvest } });
  }));

  router.get("/alerts", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const pool = getPool(config);
    const today = getToday(config);
    const userRes = await pool.query<{ district: string | null; lang: string }>(
      `select district, lang from app_user where id = $1`,
      [req.user!.id]
    );
    const district = userRes.rows[0]?.district;
    const alertsRes = district
      ? await pool.query<Bulletin>(
          `select kind, source, district, crop, pest, body, url, issued_on::text as issued_on, valid_to::text as valid_to, is_sample
           from bulletin
           where lower(district) = lower($1)
             and issued_on >= ($2::date - 7)
             and (valid_to is null or valid_to >= $2::date)
           order by issued_on desc`,
          [district, today]
        )
      : { rows: [] as Bulletin[] };
    const cropsRes = await pool.query<{ crop: string }>(
      `select s.crop from crop_season s join field f on f.id = s.field_id
       where f.user_id = $1 and s.closed_on is null`,
      [req.user!.id]
    );
    const spraysRes = await pool.query<{ sprayed_on: string }>(
      `select sprayed_on::text as sprayed_on from spray_log
       where user_id = $1 and corrected_at is null and sprayed_on >= ($2::date - 14)`,
      [req.user!.id, today]
    );
    const alerts = selectAlerts(
      alertsRes.rows,
      cropsRes.rows.map((r) => r.crop),
      spraysRes.rows.map((r) => r.sprayed_on),
      userRes.rows[0]?.lang ?? "mr"
    );
    const noticesRes = await pool.query(
      `select n.kind, n.spray_id, n.created_at,
              v.ingredient as product, sl.sprayed_on::text as sprayed_on,
              f.id as field_id, f.name as field_name
       from notice n
       join spray_log sl on sl.id = n.spray_id
       join verdict v on v.id = sl.verdict_id
       join crop_season cs on cs.id = sl.season_id
       join field f on f.id = cs.field_id
       where n.user_id = $1
       order by n.created_at desc`,
      [req.user!.id]
    );
    res.json({ ok: true, data: { alerts, notices: noticesRes.rows } });
  }));

  router.get("/help", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const pool = getPool(config);
    const userRes = await pool.query<{ district: string | null }>(
      `select district from app_user where id = $1`,
      [req.user!.id]
    );
    const district = userRes.rows[0]?.district;
    if (!district) {
      res.json({ ok: true, data: [] });
      return;
    }
    const { rows } = await pool.query(
      `select name, phone, source_url from help_contact where lower(district) = lower($1) order by name`,
      [district]
    );
    res.json({ ok: true, data: rows });
  }));

  router.post("/memberships", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = joinMembershipSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const pool = getPool(config);
    const orgRes = await pool.query<{ id: string; name: string; kind: string }>(
      `select id, name, kind from organisation where join_code = $1`,
      [parsed.data.join_code]
    );
    const org = orgRes.rows[0];
    if (!org) {
      res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Invalid join code" } });
      return;
    }
    await pool.query(
      `insert into org_member (org_id, user_id) values ($1, $2) on conflict do nothing`,
      [org.id, req.user!.id]
    );
    res.status(201).json({ ok: true, data: { org_id: org.id, name: org.name, kind: org.kind } });
  }));

  router.get("/memberships", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const pool = getPool(config);
    const { rows } = await pool.query(
      `select o.id as org_id, o.name, o.kind
       from org_member m
       join organisation o on o.id = m.org_id
       where m.user_id = $1
       order by o.name`,
      [req.user!.id]
    );
    res.json({ ok: true, data: rows });
  }));

  return router;
}

export async function computeSeasonHarvest(
  pool: ReturnType<typeof getPool>,
  config: PlatformConfig,
  userId: string,
  seasonId: string
) {
  const { rows } = await pool.query<{
    id: string;
    verdict_id: string;
    ingredient: string | null;
    sprayed_on: string;
    status: "registered" | "restricted" | "banned" | "not_approved" | "unknown";
    wait_days: number | null;
    corrected_at: string | null;
  }>(
    `select sl.id, sl.verdict_id, v.ingredient, sl.sprayed_on::text as sprayed_on,
            v.status, v.wait_days, sl.corrected_at::text as corrected_at
     from spray_log sl
     join verdict v on v.id = sl.verdict_id
     where sl.season_id = $1 and sl.user_id = $2 and sl.corrected_at is null`,
    [seasonId, userId]
  );

  if (rows.length === 0) {
    return computeHarvest([]);
  }

  const reval = await revalidateVerdicts(config, rows.map((r) => r.verdict_id));
  if (!reval.available) {
    return { status: "unknown" as const, ready_after: null, reason: "recheck_unavailable" as const, windows: [] };
  }

  const byVerdict = new Map(reval.items.map((item) => [item.verdict_id, item]));
  for (const r of rows) {
    const check = byVerdict.get(r.verdict_id);
    if (check?.changed) {
      await pool.query(
        `insert into notice (user_id, spray_id, kind) values ($1, $2, $3) on conflict do nothing`,
        [userId, r.id, check.changed]
      );
    }
  }

  return computeHarvest(
    rows.map((r) => {
      const check = byVerdict.get(r.verdict_id);
      return {
        spray_id: r.id,
        ingredient: r.ingredient,
        sprayed_on: r.sprayed_on,
        wait_days: check ? check.wait_days : r.wait_days,
        status: check ? check.status : r.status,
        corrected_at: r.corrected_at,
        recheck_changed: check ? check.changed : null,
      };
    })
  );
}
