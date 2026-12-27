import type { NextFunction, Request, Response } from "express";
import { verifyAccessToken, type UserRole } from "../lib/auth.js";
import type { PlatformConfig } from "../lib/config.js";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    role: UserRole;
  };
}

export function requireAuth(config: PlatformConfig) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    const header = req.header("authorization");
    if (!header || !header.startsWith("Bearer ")) {
      res.status(401).json({
        ok: false,
        error: { code: "UNAUTHENTICATED", message: "Missing bearer token" },
      });
      return;
    }
    const token = header.slice("Bearer ".length).trim();
    try {
      const payload = await verifyAccessToken(config, token);
      req.user = { id: payload.sub, role: payload.role };
      next();
    } catch {
      res.status(401).json({
        ok: false,
        error: { code: "UNAUTHENTICATED", message: "Invalid or expired token" },
      });
    }
  };
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({
        ok: false,
        error: { code: "FORBIDDEN", message: "Insufficient permissions" },
      });
      return;
    }
    next();
  };
}
