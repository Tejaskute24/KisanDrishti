import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  generateRandomToken,
  hashPassword,
  hmacToken,
  signAccessToken,
  verifyAccessToken,
  verifyPassword,
} from "./auth.js";
import type { PlatformConfig } from "./config.js";

describe("auth helpers", () => {
  it("hashes and verifies passwords with scrypt", () => {
    const hash = hashPassword("correct-horse-battery-staple");
    expect(verifyPassword("correct-horse-battery-staple", hash)).toBe(true);
    expect(verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("hmacToken is deterministic for the same pepper", () => {
    const tok = generateRandomToken(32);
    expect(hmacToken(tok, "pepper-1")).toBe(hmacToken(tok, "pepper-1"));
    expect(hmacToken(tok, "pepper-1")).not.toBe(hmacToken(tok, "pepper-2"));
  });

  it("signs and verifies EdDSA JWT access tokens", async () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
    const privPem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const pubPem = publicKey.export({ type: "spki", format: "pem" }).toString();

    const cfg: PlatformConfig = {
      port: 4000,
      databaseUrl: "",
      engineUrl: "http://localhost:8000",
      internalToken: "",
      jwtPrivateKey: Buffer.from(privPem, "utf8").toString("base64"),
      jwtPublicKey: Buffer.from(pubPem, "utf8").toString("base64"),
      refreshPepper: "test-pepper",
      webOrigin: "http://localhost:3000",
      demoMode: false,
      demoToday: null,
    };

    const jwt = await signAccessToken(cfg, { sub: "user-123", role: "farmer" });
    const payload = await verifyAccessToken(cfg, jwt);
    expect(payload).toEqual({ sub: "user-123", role: "farmer" });
  });
});
