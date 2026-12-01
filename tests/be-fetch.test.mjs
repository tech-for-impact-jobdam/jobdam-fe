import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { beFetch, BeHttpError } from "../lib/server/be-fetch.ts";

const originalFetch = globalThis.fetch;
const originalBase = process.env.BE_BASE_URL;
const originalKey = process.env.DEV_API_KEY;
const originalMode = process.env.NODE_ENV;
afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const [name, value] of [
    ["BE_BASE_URL", originalBase],
    ["DEV_API_KEY", originalKey],
    ["NODE_ENV", originalMode],
  ]) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

test("development sends the server key, explicit user auth, no cache or redirects", async () => {
  process.env.NODE_ENV = "development";
  process.env.BE_BASE_URL = "https://jobdam-api-dev.duckdns.org/api";
  process.env.DEV_API_KEY = "a".repeat(64);
  globalThis.fetch = async (url, options) => {
    assert.equal(
      url.href,
      "https://jobdam-api-dev.duckdns.org/api/users?page=2",
    );
    assert.equal(options.headers.get("X-Dev-Api-Key"), "a".repeat(64));
    assert.equal(options.headers.get("Authorization"), "Bearer user-token");
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
    assert.equal(options.credentials, "omit");
    assert.ok(options.signal instanceof AbortSignal);
    return Response.json({ ok: true });
  };
  assert.deepEqual(
    await (
      await beFetch("/users?page=2", {
        headers: {
          "X-Dev-Api-Key": "caller-value",
          Authorization: "Bearer user-token",
        },
      })
    ).json(),
    { ok: true },
  );
});

test("internal BE works without a key and strips a caller-supplied key", async () => {
  process.env.NODE_ENV = "production";
  process.env.BE_BASE_URL = "http://backend:4000/api";
  delete process.env.DEV_API_KEY;
  globalThis.fetch = async (url, options) => {
    assert.equal(url.href, "http://backend:4000/api/health");
    assert.equal(options.headers.has("X-Dev-Api-Key"), false);
    return Response.json({ status: "ok" });
  };
  await beFetch("/health", { headers: { "X-Dev-Api-Key": "do-not-forward" } });
});

test("rejects malformed keys and routes escaping the configured BE", async () => {
  process.env.NODE_ENV = "development";
  globalThis.fetch = async () => assert.fail("must not send a request");
  process.env.BE_BASE_URL = "https://jobdam-api-dev.duckdns.org/api";
  process.env.DEV_API_KEY = "invalid";
  await assert.rejects(beFetch("/health"), /DEV_API_KEY/);
  process.env.DEV_API_KEY = "a".repeat(64);
  for (const path of [
    "https://example.com",
    "//example.com",
    "/../outside",
    "/%2e%2e/outside",
    "/\\example.com",
    "/health#secret",
  ]) {
    await assert.rejects(beFetch(path));
  }
  process.env.BE_BASE_URL = "ftp://example.com/api";
  await assert.rejects(beFetch("/health"), /BE_BASE_URL/);
});

test("environment values select arbitrary BE origins and base paths without code changes", async () => {
  process.env.NODE_ENV = "development";
  process.env.BE_BASE_URL = "https://staging.example.com/v2/backend/";
  process.env.DEV_API_KEY = "b".repeat(64);
  globalThis.fetch = async (url, options) => {
    assert.equal(url.href, "https://staging.example.com/v2/backend/health");
    assert.equal(options.headers.get("X-Dev-Api-Key"), "b".repeat(64));
    return Response.json({ status: "ok" });
  };
  await beFetch("/health");
});

test("configured keys are sent in development, production and test modes", async () => {
  process.env.BE_BASE_URL = "https://jobdam-api-dev.duckdns.org/api";
  process.env.DEV_API_KEY = "a".repeat(64);
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.headers.get("X-Dev-Api-Key"), "a".repeat(64));
    return Response.json({ status: "ok" });
  };
  for (const mode of ["development", "production", "test"]) {
    process.env.NODE_ENV = mode;
    await beFetch("/health", { headers: { "X-Dev-Api-Key": "caller-key" } });
  }
});

test("missing or empty keys are omitted in every mode", async () => {
  process.env.BE_BASE_URL = "https://jobdam-api-dev.duckdns.org/api";
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.headers.has("X-Dev-Api-Key"), false);
    return Response.json({ status: "ok" });
  };
  for (const mode of ["development", "production", "test"]) {
    process.env.NODE_ENV = mode;
    for (const key of [undefined, ""]) {
      if (key === undefined) delete process.env.DEV_API_KEY;
      else process.env.DEV_API_KEY = key;
      await beFetch("/health", { headers: { "X-Dev-Api-Key": "caller-key" } });
    }
  }
});

test("rejects invalid base configuration and plaintext key transmission in every mode", async () => {
  globalThis.fetch = async () => assert.fail("must not send a request");
  process.env.NODE_ENV = "development";
  process.env.DEV_API_KEY = "a".repeat(64);
  for (const base of [
    "",
    "https://user:password@example.com/api",
    "https://example.com/api?q=1",
    "https://example.com/api#fragment",
    "https://example.com/ bad",
  ]) {
    process.env.BE_BASE_URL = base;
    await assert.rejects(beFetch("/health"), /BE_BASE_URL/);
  }
  process.env.BE_BASE_URL = "http://localhost:4000/api";
  for (const mode of ["development", "production", "test"]) {
    process.env.NODE_ENV = mode;
    await assert.rejects(beFetch("/health"), /HTTPS/);
  }
});

test("HTTP and transport failures do not expose upstream contents", async () => {
  process.env.NODE_ENV = "production";
  process.env.BE_BASE_URL = "http://backend:4000/api";
  delete process.env.DEV_API_KEY;
  globalThis.fetch = async () =>
    new Response("private upstream details", { status: 403 });
  await assert.rejects(
    beFetch("/health"),
    (error) =>
      error instanceof BeHttpError &&
      error.status === 403 &&
      !error.message.includes("private"),
  );
  globalThis.fetch = async () => {
    throw new Error("private connection details");
  };
  await assert.rejects(
    beFetch("/health"),
    (error) => !error.message.includes("private"),
  );
});

test("only allowlisted auth error codes and safe timestamps survive upstream errors", async () => {
  process.env.BE_BASE_URL = "https://example.test/api";
  delete process.env.DEV_API_KEY;
  globalThis.fetch = async () =>
    Response.json(
      {
        code: "OTP_INVALID",
        message: "secret-key",
        details: { password: "secret" },
      },
      { status: 422 },
    );
  await assert.rejects(
    () => beFetch("/v1/auth/otp-verifications"),
    (error) =>
      error.code === "OTP_INVALID" && !JSON.stringify(error).includes("secret"),
  );
  globalThis.fetch = async () =>
    Response.json(
      { code: "unknown-secret", details: { token: "secret" } },
      { status: 401 },
    );
  await assert.rejects(
    () => beFetch("/health"),
    (error) =>
      error.code === undefined && !JSON.stringify(error).includes("secret"),
  );
});
test("oversized or malformed error bodies keep status without exposing raw data", async () => {
  process.env.BE_BASE_URL = "https://example.test/api";
  delete process.env.DEV_API_KEY;
  for (const body of [
    "not-json-secret",
    JSON.stringify({ padding: "x".repeat(17000), code: "OTP_INVALID" }),
  ]) {
    globalThis.fetch = async () => new Response(body, { status: 500 });
    await assert.rejects(
      () => beFetch("/health"),
      (error) => error.status === 500 && error.code === undefined,
    );
  }
});

test("origin scope reaches /v1 without changing configured /api health calls", async () => {
  process.env.BE_BASE_URL = "https://example.test/api";
  delete process.env.DEV_API_KEY;
  const urls = [];
  globalThis.fetch = async (url, options) => {
    urls.push(url.href);
    assert.equal(options.pathBase, undefined);
    return Response.json({});
  };
  await beFetch("/v1/auth/session", { pathBase: "origin" });
  await beFetch("/health");
  assert.deepEqual(urls, [
    "https://example.test/v1/auth/session",
    "https://example.test/api/health",
  ]);
  await assert.rejects(beFetch("/v1/../health", { pathBase: "origin" }));
  await assert.rejects(beFetch("/health", { pathBase: "origin" }));
});
