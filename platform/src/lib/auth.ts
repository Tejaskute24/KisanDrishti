import crypto from "node:crypto";
import { importPKCS8, importSPKI, jwtVerify, SignJWT, type KeyLike } from "jose";
import type { PlatformConfig } from "./config.js";

export type UserRole = "farmer" | "fpo" | "buyer";

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
}

let cachedPrivKey: KeyLike | null = null;
let cachedPubKey: KeyLike | null = null;

async function getPrivateKey(config: PlatformConfig): Promise<KeyLike> {
  if (cachedPrivKey) return cachedPrivKey;
  if (!config.jwtPrivateKey) throw new Error("JWT_PRIVATE_KEY is not configured");
  const pem = Buffer.from(config.jwtPrivateKey, "base64").toString("utf8");
  cachedPrivKey = await importPKCS8(pem, "EdDSA");
  return cachedPrivKey;
}

async function getPublicKey(config: PlatformConfig): Promise<KeyLike> {
  if (cachedPubKey) return cachedPubKey;
  if (!config.jwtPublicKey) throw new Error("JWT_PUBLIC_KEY is not configured");
  const pem = Buffer.from(config.jwtPublicKey, "base64").toString("utf8");
  cachedPubKey = await importSPKI(pem, "EdDSA");
  return cachedPubKey;
}

export async function signAccessToken(
  config: PlatformConfig,
  payload: AccessTokenPayload
): Promise<string> {
  const key = await getPrivateKey(config);
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "EdDSA" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(key);
}

export async function verifyAccessToken(
  config: PlatformConfig,
  token: string
): Promise<AccessTokenPayload> {
  const key = await getPublicKey(config);
  const { payload } = await jwtVerify(token, key, { algorithms: ["EdDSA"] });
  if (typeof payload.sub !== "string" || typeof payload.role !== "string") {
    throw new Error("Invalid token payload");
  }
  return { sub: payload.sub, role: payload.role as UserRole };
}

export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hmacToken(secret: string, pepper: string): string {
  return crypto.createHmac("sha256", pepper || "dev-pepper").update(secret).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}
