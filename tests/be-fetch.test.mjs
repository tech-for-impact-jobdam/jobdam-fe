import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { beFetch, BeHttpError } from "../lib/server/be-fetch.ts";

const originalFetch = globalThis.fetch;
const originalBase = process.env.BE_BASE_URL;
const originalKey = process.env.DEV_API_KEY;
afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const [name, value] of [["BE_BASE_URL", originalBase], ["DEV_API_KEY", originalKey]]) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

test("public BE gets the server key, explicit user auth, no cache or redirects", async () => {
  process.env.BE_BASE_URL = "https://jobdam-api-dev.duckdns.org/api";
  process.env.DEV_API_KEY = "a".repeat(64);
  globalThis.fetch = async (url, options) => {
    assert.equal(url.href, "https://jobdam-api-dev.duckdns.org/api/users?page=2");
    assert.equal(options.headers.get("X-Dev-Api-Key"), "a".repeat(64));
    assert.equal(options.headers.get("Authorization"), "Bearer user-token");
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
    assert.equal(options.credentials, "omit");
    assert.ok(options.signal instanceof AbortSignal);
    return Response.json({ ok: true });
  };
  assert.deepEqual(await (await beFetch("/users?page=2", {
    headers: { "X-Dev-Api-Key": "caller-value", Authorization: "Bearer user-token" },
  })).json(), { ok: true });
});

test("internal BE works without a key and strips a caller-supplied key", async () => {
  process.env.BE_BASE_URL = "http://backend:4000/api";
  delete process.env.DEV_API_KEY;
  globalThis.fetch = async (url, options) => {
    assert.equal(url.href, "http://backend:4000/api/health");
    assert.equal(options.headers.has("X-Dev-Api-Key"), false);
    return Response.json({ status: "ok" });
  };
  await beFetch("/health", { headers: { "X-Dev-Api-Key": "do-not-forward" } });
});

test("rejects missing external key and routes escaping the configured BE", async () => {
  globalThis.fetch = async () => assert.fail("must not send a request");
  process.env.BE_BASE_URL = "https://jobdam-api-dev.duckdns.org/api";
  delete process.env.DEV_API_KEY;
  await assert.rejects(beFetch("/health"), /DEV_API_KEY/);
  process.env.DEV_API_KEY = "a".repeat(64);
  for (const path of ["https://example.com", "//example.com", "/../outside", "/%2e%2e/outside", "/\\example.com", "/health#secret"]) {
    await assert.rejects(beFetch(path));
  }
  process.env.BE_BASE_URL = "https://example.com/api";
  await assert.rejects(beFetch("/health"), /BE_BASE_URL/);
});

test("HTTP and transport failures do not expose upstream contents", async () => {
  process.env.BE_BASE_URL = "http://backend:4000/api";
  globalThis.fetch = async () => new Response("private upstream details", { status: 403 });
  await assert.rejects(beFetch("/health"), (error) =>
    error instanceof BeHttpError && error.status === 403 && !error.message.includes("private"));
  globalThis.fetch = async () => { throw new Error("private connection details"); };
  await assert.rejects(beFetch("/health"), (error) => !error.message.includes("private"));
});
