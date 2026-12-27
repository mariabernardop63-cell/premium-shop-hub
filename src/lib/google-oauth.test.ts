import type { User } from "@supabase/supabase-js";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import {
  GOOGLE_CALLBACK_PATH,
  buildGoogleAuthorizeUrl,
  buildSessionBridgeHash,
  needsWhatsappCompletion,
  parseSessionBridgeHash,
  resolvePublicOrigin,
  sanitizeOAuthNextPath,
} from "./google-oauth";
import {
  handleGoogleOAuthStart,
  sealGoogleOAuthCookie,
  verifyGoogleOAuthCookie,
} from "./google-oauth.server";

describe("google-oauth pure helpers", () => {
  it("sanitizes post-login redirect paths against open redirects", () => {
    assert.equal(sanitizeOAuthNextPath("/conta"), "/conta");
    assert.equal(sanitizeOAuthNextPath("/recargas?tab=ff"), "/recargas?tab=ff");
    assert.equal(sanitizeOAuthNextPath("https://evil.example"), "/conta");
    assert.equal(sanitizeOAuthNextPath("//evil.example/phish"), "/conta");
    assert.equal(sanitizeOAuthNextPath("/\\evil.example"), "/conta");
    assert.equal(sanitizeOAuthNextPath("/conta\r\nSet-Cookie: a=b"), "/conta");
    assert.equal(sanitizeOAuthNextPath(""), "/conta");
  });

  it("normalizes canonical domain origins while keeping localhost for dev", () => {
    assert.equal(
      resolvePublicOrigin("https://alphagamer.online/api/auth/google/start"),
      "https://www.alphagamer.online",
    );
    assert.equal(
      resolvePublicOrigin("https://www.alphagamer.online/api/auth/google/start"),
      "https://www.alphagamer.online",
    );
    assert.equal(
      resolvePublicOrigin("http://localhost:3000/api/auth/google/start"),
      "http://localhost:3000",
    );
  });

  it("builds Google OAuth authorize URL pointing redirect_uri at alphagamer.online callback", () => {
    const rawNonce = "raw-nonce-sample";
    const nonceHash = createHash("sha256").update(rawNonce).digest("hex");
    const authUrl = new URL(
      buildGoogleAuthorizeUrl({
        clientId: "123456.apps.googleusercontent.com",
        redirectUri: `https://www.alphagamer.online${GOOGLE_CALLBACK_PATH}`,
        state: "csrf-state-123",
        nonceHash,
      }),
    );

    assert.equal(authUrl.origin, "https://accounts.google.com");
    assert.equal(
      authUrl.searchParams.get("redirect_uri"),
      "https://www.alphagamer.online/api/auth/google/callback",
    );
    assert.equal(authUrl.searchParams.get("nonce"), nonceHash);
    assert.equal(authUrl.searchParams.get("state"), "csrf-state-123");
    assert.equal(authUrl.searchParams.get("response_type"), "code");
  });

  it("round-trips Supabase session tokens via URL fragment bridge", () => {
    const hash = buildSessionBridgeHash({
      accessToken: "at_token_123",
      refreshToken: "rt_token_456",
    });
    assert.deepEqual(parseSessionBridgeHash(hash), {
      accessToken: "at_token_123",
      refreshToken: "rt_token_456",
    });
    assert.equal(parseSessionBridgeHash("#only=something"), null);
  });

  it("seals and verifies HMAC state cookie and rejects tampering or expiry", () => {
    const secret = "test-secret-key-for-oauth";
    const now = 1_700_000_000_000;
    const token = sealGoogleOAuthCookie(
      {
        state: "state-abc",
        nonce: "raw-nonce-xyz",
        next: "/recargas",
        redirectUri: "https://www.alphagamer.online/api/auth/google/callback",
        exp: now + 60_000,
      },
      secret,
    );

    const decoded = verifyGoogleOAuthCookie(token, secret, now + 10_000);
    assert.ok(decoded);
    assert.equal(decoded.state, "state-abc");
    assert.equal(decoded.nonce, "raw-nonce-xyz");
    assert.equal(decoded.next, "/recargas");

    // Expired
    assert.equal(verifyGoogleOAuthCookie(token, secret, now + 120_000), null);

    // Tampered
    const tampered = `x${token.slice(1)}`;
    assert.equal(verifyGoogleOAuthCookie(tampered, secret, now + 10_000), null);
  });

  it("requires WhatsApp completion only for Google users lacking a valid number", () => {
    const googleUser = {
      id: "u1",
      app_metadata: { provider: "google" },
      user_metadata: {},
    } as unknown as User;

    const emailUser = {
      id: "u2",
      app_metadata: { provider: "email" },
      user_metadata: {},
    } as unknown as User;

    assert.equal(
      needsWhatsappCompletion({ user: googleUser, profile: null, profileLoaded: false }),
      false,
    );
    assert.equal(
      needsWhatsappCompletion({ user: googleUser, profile: null, profileLoaded: true }),
      true,
    );
    assert.equal(
      needsWhatsappCompletion({
        user: googleUser,
        profile: {
          id: "u1",
          full_name: "Ana",
          avatar_url: null,
          phone: "+258841234567",
          created_at: "2026-01-01T00:00:00Z",
        },
        profileLoaded: true,
      }),
      false,
    );
    assert.equal(
      needsWhatsappCompletion({ user: emailUser, profile: null, profileLoaded: true }),
      false,
    );
  });

  it("handles start check and 302 custom-domain redirect when credentials are set", async () => {
    const prevId = process.env.GOOGLE_CLIENT_ID;
    const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
    process.env.GOOGLE_CLIENT_ID = "client-123.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "secret-xyz";
    try {
      const probeRes = await handleGoogleOAuthStart(
        new Request("https://alphagamer.online/api/auth/google/start?mode=check"),
      );
      assert.equal(probeRes.status, 200);
      assert.deepEqual(await probeRes.json(), { customDomainReady: true });

      const startRes = await handleGoogleOAuthStart(
        new Request("https://alphagamer.online/api/auth/google/start?next=/recargas"),
      );
      assert.equal(startRes.status, 302);
      const location = new URL(startRes.headers.get("location") ?? "");
      assert.equal(location.origin, "https://accounts.google.com");
      assert.equal(
        location.searchParams.get("redirect_uri"),
        "https://www.alphagamer.online/api/auth/google/callback",
      );

      const setCookie = startRes.headers.get("set-cookie") ?? "";
      assert.match(setCookie, /ag_g_oauth=/);
      assert.match(setCookie, /HttpOnly/);
      assert.match(setCookie, /Secure/);

      const rawToken = decodeURIComponent(setCookie.split(";")[0].split("=").slice(1).join("="));
      const parsed = verifyGoogleOAuthCookie(rawToken);
      assert.ok(parsed);
      assert.equal(parsed.next, "/recargas");
      assert.equal(parsed.state, location.searchParams.get("state"));
      assert.equal(
        createHash("sha256").update(parsed.nonce, "utf8").digest("hex"),
        location.searchParams.get("nonce"),
      );
    } finally {
      if (prevId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = prevId;
      if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
      else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
    }
  });
});
