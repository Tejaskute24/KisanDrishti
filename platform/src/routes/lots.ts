import { Router, type Response } from "express";
import { z } from "zod";
import { getToday, type PlatformConfig } from "../lib/config.js";
import { getPool } from "../lib/db.js";
import { revalidateVerdicts } from "../lib/engine.js";
import { asyncHandler, uuidSchema } from "../lib/http.js";
import { requireAuth, requireRole, type AuthenticatedRequest } from "../middleware/auth.js";
import { computeHarvest } from "../services/harvest.js";
import { computeSeasonHarvest } from "./farmer.js";

const createLotSchema = z
  .object({
    season_id: z.string().uuid(),
    quantity_kg: z.number().positive(),
  })
  .strict();

const shareLotSchema = z
  .object({
    org_id: z.guid(),
  })
  .strict();

type Badge = "flagged" | "cannot_verify" | "no_sprays" | "waiting" | "clear";

function computeBadge(harvest: { status: string; ready_after: string | null; reason: string | null }, today: string): Badge {
  if (harvest.reason === "since_banned" || harvest.reason === "not_registered") return "flagged";
  if (harvest.status === "unknown") return "cannot_verify";
  if (harvest.status === "no_sprays") return "no_sprays";
  if (harvest.ready_after && harvest.ready_after > today) return "waiting";
  return "clear";
}

export function createLotsRouter(config: PlatformConfig): Router {
  const router = Router();
  const auth = requireAuth(config);

  router.post("/lots", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = createLotSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const pool = getPool(config);
    const seasonRes = await pool.query(
      `select cs.id, cs.crop, cs.started_on::text as started_on
       from crop_season cs
       join field f on f.id = cs.field_id
       where cs.id = $1 and f.user_id = $2`,
      [parsed.data.season_id, req.user!.id]
    );
    const season = seasonRes.rows[0];
    if (!season) {
      res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Season not found" } });
      return;
    }
    const entriesRes = await pool.query(
      `select sl.id, sl.sprayed_on::text as sprayed_on, v.ingredient, v.formulation,
              v.status, v.wait_days, v.source_as_on::text as source_as_on,
              rr.page, rr.row_no
       from spray_log sl
       join verdict v on v.id = sl.verdict_id
       left join registry_row rr on rr.id = v.registry_row_id
       where sl.season_id = $1 and sl.user_id = $2 and sl.corrected_at is null
       order by sl.sprayed_on asc`,
      [season.id, req.user!.id]
    );
    const harvest = await computeSeasonHarvest(pool, config, req.user!.id, season.id);
    const declaration = {
      crop: season.crop,
      season_started_on: season.started_on,
      generated_at: new Date().toISOString(),
      coverage_note: "Covers only sprays recorded in this app.",
      entries: entriesRes.rows,
      harvest,
    };
    const { rows } = await pool.query(
      `insert into lot (season_id, user_id, quantity_kg, declaration)
       values ($1, $2, $3, $4::jsonb)
       returning id, quantity_kg, declaration, created_at`,
      [season.id, req.user!.id, parsed.data.quantity_kg, JSON.stringify(declaration)]
    );
    res.status(201).json({
      ok: true,
      data: { ...rows[0], quantity_kg: Number(rows[0].quantity_kg), shares: [] },
    });
  }));

  router.get("/lots", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const pool = getPool(config);
    const { rows } = await pool.query(
      `select l.id, l.season_id, l.quantity_kg, l.declaration, l.created_at,
              f.name as field_name,
              coalesce(
                json_agg(json_build_object('org_id', s.org_id, 'org_name', o.name,
                                           'granted_at', s.granted_at, 'revoked_at', s.revoked_at))
                  filter (where s.org_id is not null), '[]') as shares
       from lot l
       join crop_season cs on cs.id = l.season_id
       join field f on f.id = cs.field_id
       left join lot_share s on s.lot_id = l.id
       left join organisation o on o.id = s.org_id
       where l.user_id = $1
       group by l.id, f.name
       order by l.created_at desc`,
      [req.user!.id]
    );
    res.json({
      ok: true,
      data: rows.map((r) => ({ ...r, quantity_kg: Number(r.quantity_kg) })),
    });
  }));

  router.post("/lots/:id/share", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (!uuidSchema.safeParse(req.params.id).success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: "Invalid lot id" } });
      return;
    }
    const parsed = shareLotSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: parsed.error.message } });
      return;
    }
    const pool = getPool(config);
    const lotRes = await pool.query(`select id from lot where id = $1 and user_id = $2`, [
      req.params.id,
      req.user!.id,
    ]);
    if (!lotRes.rows[0]) {
      res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Lot not found" } });
      return;
    }
    const orgRes = await pool.query(`select id from organisation where id = $1`, [parsed.data.org_id]);
    if (!orgRes.rows[0]) {
      res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Organisation not found" } });
      return;
    }
    await pool.query(
      `insert into lot_share (lot_id, org_id, granted_at, revoked_at)
       values ($1, $2, now(), null)
       on conflict (lot_id, org_id)
       do update set granted_at = now(), revoked_at = null`,
      [req.params.id, parsed.data.org_id]
    );
    res.json({ ok: true, data: { lot_id: req.params.id, org_id: parsed.data.org_id, shared: true } });
  }));

  router.delete("/lots/:id/share/:orgId", auth, requireRole("farmer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (!uuidSchema.safeParse(req.params.id).success || !uuidSchema.safeParse(req.params.orgId).success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: "Invalid lot or organisation id" } });
      return;
    }
    const pool = getPool(config);
    const lotRes = await pool.query(`select id from lot where id = $1 and user_id = $2`, [
      req.params.id,
      req.user!.id,
    ]);
    if (!lotRes.rows[0]) {
      res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Lot not found" } });
      return;
    }
    await pool.query(
      `update lot_share set revoked_at = now() where lot_id = $1 and org_id = $2`,
      [req.params.id, req.params.orgId]
    );
    res.json({ ok: true, data: { lot_id: req.params.id, org_id: req.params.orgId, revoked: true } });
  }));

  router.get("/org/me", auth, requireRole("fpo", "buyer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const pool = getPool(config);
    const { rows } = await pool.query(
      `select o.id, o.name, o.kind, o.plan, o.join_code
       from organisation o
       join org_member m on m.org_id = o.id
       where m.user_id = $1
       limit 1`,
      [req.user!.id]
    );
    if (!rows[0]) {
      res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Organisation not found" } });
      return;
    }
    res.json({ ok: true, data: rows[0] });
  }));

  router.get("/org/members", auth, requireRole("fpo"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const pool = getPool(config);
    const { rows } = await pool.query(
      `select left(u.id::text, 8) as label, u.district, u.created_at as joined_at
       from org_member m
       join org_member self on self.org_id = m.org_id and self.user_id = $1
       join app_user u on u.id = m.user_id
       where u.role = 'farmer'
       order by u.created_at desc`,
      [req.user!.id]
    );
    res.json({ ok: true, data: rows });
  }));

  async function batchComputeSeasonHarvests(
    pool: ReturnType<typeof getPool>,
    lots: Array<{ season_id: string; user_id: string }>
  ) {
    const result = new Map<string, ReturnType<typeof computeHarvest>>();
    if (lots.length === 0) return result;

    const seasonIds = [...new Set(lots.map((l) => l.season_id))];
    const { rows } = await pool.query<{
      season_id: string;
      user_id: string;
      id: string;
      verdict_id: string;
      ingredient: string | null;
      sprayed_on: string;
      status: "registered" | "restricted" | "banned" | "not_approved" | "unknown";
      wait_days: number | null;
      corrected_at: string | null;
    }>(
      `select sl.season_id, sl.user_id, sl.id, sl.verdict_id, v.ingredient,
              sl.sprayed_on::text as sprayed_on, v.status, v.wait_days, sl.corrected_at::text as corrected_at
       from spray_log sl
       join verdict v on v.id = sl.verdict_id
       where sl.season_id = any($1::uuid[]) and sl.corrected_at is null`,
      [seasonIds]
    );

    const bySeason = new Map<string, typeof rows>();
    const verdictIds = new Set<string>();
    for (const r of rows) {
      const list = bySeason.get(r.season_id) ?? [];
      list.push(r);
      bySeason.set(r.season_id, list);
      verdictIds.add(r.verdict_id);
    }

    const reval = verdictIds.size > 0
      ? await revalidateVerdicts(config, [...verdictIds])
      : { available: true, items: [] as Array<{ verdict_id: string; status: "registered" | "restricted" | "banned" | "not_approved" | "unknown"; wait_days: number | null; changed: "since_banned" | "label_changed" | null }> };

    if (!reval.available) {
      for (const l of lots) {
        const key = `${l.user_id}:${l.season_id}`;
        const entries = bySeason.get(l.season_id) ?? [];
        result.set(
          key,
          entries.length === 0
            ? computeHarvest([])
            : { status: "unknown", ready_after: null, reason: "recheck_unavailable", windows: [] }
        );
      }
      return result;
    }

    const byVerdict = new Map(reval.items.map((item) => [item.verdict_id, item]));
    for (const l of lots) {
      const key = `${l.user_id}:${l.season_id}`;
      const entries = (bySeason.get(l.season_id) ?? []).filter((e) => e.user_id === l.user_id);
      result.set(
        key,
        computeHarvest(
          entries.map((r) => {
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
        )
      );
    }
    return result;
  }

  router.get("/org/lots", auth, requireRole("fpo", "buyer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const pool = getPool(config);
    const today = getToday(config);
    const { rows } = await pool.query(
      `select l.id, l.season_id, l.user_id, l.quantity_kg, l.declaration,
              ls.granted_at, u.district, cs.crop
       from lot_share ls
       join org_member m on m.org_id = ls.org_id and m.user_id = $1
       join lot l on l.id = ls.lot_id
       join app_user u on u.id = l.user_id
       join crop_season cs on cs.id = l.season_id
       where ls.revoked_at is null
       order by ls.granted_at desc`,
      [req.user!.id]
    );

    const harvestMap = await batchComputeSeasonHarvests(pool, rows);
    const out = rows.map((r) => {
      const liveHarvest = harvestMap.get(`${r.user_id}:${r.season_id}`) ?? computeHarvest([]);
      const snapHarvest = r.declaration?.harvest ?? { status: "unknown", ready_after: null, reason: null };
      const changedSinceShared =
        JSON.stringify(liveHarvest.ready_after) !== JSON.stringify(snapHarvest.ready_after) ||
        liveHarvest.status !== snapHarvest.status;
      return {
        id: r.id,
        farmer_label: String(r.user_id).slice(0, 8),
        district: r.district,
        crop: r.crop,
        quantity_kg: Number(r.quantity_kg),
        badge: computeBadge(liveHarvest, today),
        harvest: liveHarvest,
        changed_since_shared: changedSinceShared,
        granted_at: r.granted_at,
      };
    });
    res.json({ ok: true, data: out });
  }));

  router.get("/org/lots/:id", auth, requireRole("fpo", "buyer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (!uuidSchema.safeParse(req.params.id).success) {
      res.status(400).json({ ok: false, error: { code: "VALIDATION", message: "Invalid lot id" } });
      return;
    }
    const pool = getPool(config);
    const today = getToday(config);
    const { rows } = await pool.query(
      `select l.id, l.season_id, l.user_id, l.quantity_kg, l.declaration,
              ls.granted_at, u.district, cs.crop
       from lot_share ls
       join org_member m on m.org_id = ls.org_id and m.user_id = $1
       join lot l on l.id = ls.lot_id
       join app_user u on u.id = l.user_id
       join crop_season cs on cs.id = l.season_id
       where ls.revoked_at is null and l.id = $2`,
      [req.user!.id, req.params.id]
    );
    const r = rows[0];
    if (!r) {
      res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Lot not found" } });
      return;
    }
    const liveHarvest = await computeSeasonHarvest(pool, config, r.user_id, r.season_id);
    const snapHarvest = r.declaration?.harvest ?? { status: "unknown", ready_after: null, reason: null };
    const changedSinceShared =
      JSON.stringify(liveHarvest.ready_after) !== JSON.stringify(snapHarvest.ready_after) ||
      liveHarvest.status !== snapHarvest.status;
    res.json({
      ok: true,
      data: {
        id: r.id,
        farmer_label: String(r.user_id).slice(0, 8),
        district: r.district,
        crop: r.crop,
        quantity_kg: Number(r.quantity_kg),
        badge: computeBadge(liveHarvest, today),
        harvest: liveHarvest,
        changed_since_shared: changedSinceShared,
        granted_at: r.granted_at,
        declaration: r.declaration,
        live: {
          ...r.declaration,
          harvest: liveHarvest,
        },
      },
    });
  }));

  router.get("/org/summary", auth, requireRole("fpo", "buyer"), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const pool = getPool(config);
    const today = getToday(config);
    const { rows } = await pool.query(
      `select l.season_id, l.user_id
       from lot_share ls
       join org_member m on m.org_id = ls.org_id and m.user_id = $1
       join lot l on l.id = ls.lot_id
       where ls.revoked_at is null`,
      [req.user!.id]
    );
    const summary = { lots: rows.length, ready_this_week: 0, flagged: 0, cannot_verify: 0 };
    const weekLater = new Date(`${today}T00:00:00Z`);
    weekLater.setUTCDate(weekLater.getUTCDate() + 7);
    const weekLaterStr = weekLater.toISOString().slice(0, 10);

    const harvestMap = await batchComputeSeasonHarvests(pool, rows);
    for (const r of rows) {
      const h = harvestMap.get(`${r.user_id}:${r.season_id}`) ?? computeHarvest([]);
      const badge = computeBadge(h, today);
      if (badge === "flagged") summary.flagged += 1;
      else if (badge === "cannot_verify") summary.cannot_verify += 1;
      if (h.ready_after && h.ready_after >= today && h.ready_after <= weekLaterStr) {
        summary.ready_this_week += 1;
      }
    }
    res.json({ ok: true, data: summary });
  }));

  return router;
}
