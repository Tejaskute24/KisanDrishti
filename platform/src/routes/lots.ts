import { Router, type Response } from "express";
import { z } from "zod";
import { getToday, type PlatformConfig } from "../lib/config.js";
import { getPool } from "../lib/db.js";
import { requireAuth, requireRole, type AuthenticatedRequest } from "../middleware/auth.js";
import { computeSeasonHarvest } from "./farmer.js";

const createLotSchema = z
  .object({
    season_id: z.string().uuid(),
    quantity_kg: z.number().positive(),
  })
  .strict();

const shareLotSchema = z
  .object({
    org_id: z.string().uuid(),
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

  router.post("/lots", auth, requireRole("farmer"), async (req: AuthenticatedRequest, res: Response) => {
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
  });

  router.get("/lots", auth, requireRole("farmer"), async (req: AuthenticatedRequest, res: Response) => {
    const pool = getPool(config);
    const { rows } = await pool.query(
      `select id, season_id, quantity_kg, declaration, created_at
       from lot where user_id = $1 order by created_at desc`,
      [req.user!.id]
    );
    res.json({
      ok: true,
      data: rows.map((r) => ({ ...r, quantity_kg: Number(r.quantity_kg) })),
    });
  });

  router.post("/lots/:id/share", auth, requireRole("farmer"), async (req: AuthenticatedRequest, res: Response) => {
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
    await pool.query(
      `insert into lot_share (lot_id, org_id, granted_at, revoked_at)
       values ($1, $2, now(), null)
       on conflict (lot_id, org_id)
       do update set granted_at = now(), revoked_at = null`,
      [req.params.id, parsed.data.org_id]
    );
    res.json({ ok: true, data: { lot_id: req.params.id, org_id: parsed.data.org_id, shared: true } });
  });

  router.delete("/lots/:id/share/:orgId", auth, requireRole("farmer"), async (req: AuthenticatedRequest, res: Response) => {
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
  });

  router.get("/org/me", auth, requireRole("fpo", "buyer"), async (req: AuthenticatedRequest, res: Response) => {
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
  });

  router.get("/org/members", auth, requireRole("fpo"), async (req: AuthenticatedRequest, res: Response) => {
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
  });

  router.get("/org/lots", auth, requireRole("fpo", "buyer"), async (req: AuthenticatedRequest, res: Response) => {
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

    const out = await Promise.all(
      rows.map(async (r) => {
        const liveHarvest = await computeSeasonHarvest(pool, config, r.user_id, r.season_id);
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
      })
    );
    res.json({ ok: true, data: out });
  });

  router.get("/org/lots/:id", auth, requireRole("fpo", "buyer"), async (req: AuthenticatedRequest, res: Response) => {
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
  });

  router.get("/org/summary", auth, requireRole("fpo", "buyer"), async (req: AuthenticatedRequest, res: Response) => {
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

    for (const r of rows) {
      const h = await computeSeasonHarvest(pool, config, r.user_id, r.season_id);
      const badge = computeBadge(h, today);
      if (badge === "flagged") summary.flagged += 1;
      else if (badge === "cannot_verify") summary.cannot_verify += 1;
      if (h.ready_after && h.ready_after >= today && h.ready_after <= weekLaterStr) {
        summary.ready_this_week += 1;
      }
    }
    res.json({ ok: true, data: summary });
  });

  return router;
}
