import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import {
  createVoiceCapture,
  MAX_AUDIO_BYTES,
} from "../features/service-api/voice-capture.ts";
import { offerResponseExpired } from "../features/service-api/offer-response-window.ts";
function recorderHarness(getMedia) {
  const result = {
    states: [],
    errors: [],
    blobs: [],
    stops: 0,
    recorder: null,
  };
  const stream = { getTracks: () => [{ stop: () => result.stops++ }] };
  class Recorder {
    static isTypeSupported(t) {
      return t.startsWith("audio/webm");
    }
    constructor(_media, opts) {
      this.mimeType = opts.mimeType;
      this.state = "inactive";
      result.recorder = this;
    }
    start() {
      this.state = "recording";
    }
    stop() {
      this.state = "inactive";
      this.onstop?.();
    }
  }
  result.capture = createVoiceCapture(
    {
      state: (v) => result.states.push(v),
      error: (v) => result.errors.push(v),
      complete: (v) => result.blobs.push(v),
    },
    { getMedia: getMedia || (() => Promise.resolve(stream)), Recorder },
  );
  return { result, stream };
}
test("recording stop yields audio and releases microphone; cancel never uploads", async () => {
  const { result } = recorderHarness();
  await result.capture.start();
  result.recorder.ondataavailable({ data: new Blob(["audio"]) });
  result.capture.stop();
  assert.equal(result.blobs.length, 1);
  assert.equal(result.blobs[0].type, "audio/webm;codecs=opus");
  assert.equal(result.stops, 1);
  await result.capture.start();
  result.recorder.ondataavailable({ data: new Blob(["discard"]) });
  result.capture.cancel();
  assert.equal(result.blobs.length, 1);
  assert.equal(result.stops, 2);
});
test("cancelling pending microphone permission releases the late stream", async () => {
  let resolve;
  const { result, stream } = recorderHarness(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const pending = result.capture.start();
  result.capture.cancel();
  resolve(stream);
  await pending;
  assert.equal(result.stops, 1);
  assert.equal(result.recorder, null);
  assert.equal(result.blobs.length, 0);
});
test("recording permission denial and size limit do not return partial audio", async () => {
  const denied = recorderHarness(() =>
    Promise.reject(new DOMException("denied", "NotAllowedError")),
  ).result;
  await denied.capture.start();
  assert.match(denied.errors[0], /마이크 사용을 허용/);
  const { result } = recorderHarness();
  await result.capture.start();
  result.recorder.ondataavailable({
    data: new Blob([new Uint8Array(MAX_AUDIO_BYTES + 1)]),
  });
  assert.equal(result.blobs.length, 0);
  assert.equal(result.stops, 1);
  assert.match(result.errors[0], /너무 길/);
});
function uploadHarness({
  session = "test-session",
  status = 200,
  payload = { text: "음성 답변", secret: "private" },
} = {}) {
  const exports = {},
    calls = [];
  class HttpError extends Error {
    constructor(status) {
      super("private upstream");
      this.status = status;
    }
  }
  vm.runInNewContext(
    ts.transpileModule(
      readFileSync(
        new URL("../features/service-api/voice-actions.ts", import.meta.url),
        "utf8",
      ),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
        },
      },
    ).outputText,
    {
      exports,
      File,
      FormData,
      require(name) {
        if (name === "next/headers")
          return {
            cookies: async () => ({
              get: () => (session ? { value: session } : undefined),
            }),
          };
        if (name === "../auth/senior-service")
          return { SESSION_COOKIE: "session" };
        if (name === "../../lib/server/be-fetch")
          return {
            BeHttpError: HttpError,
            beFetch: async (path, options) => {
              calls.push({ path, options });
              if (status >= 400) throw new HttpError(status);
              return Response.json(payload, { status });
            },
          };
        throw Error(name);
      },
    },
  );
  return { send: exports.transcribeVoice, calls };
}
function audioForm() {
  const form = new FormData();
  form.set(
    "file",
    new File(["fake audio"], "recording.webm", { type: "audio/webm" }),
  );
  form.set("questionCode", "ROLE");
  return form;
}
test("STT forwards authenticated multipart and returns only text, including silence", async () => {
  const h = uploadHarness(),
    result = await h.send(audioForm());
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    ok: true,
    data: { text: "음성 답변" },
  });
  assert.equal(h.calls[0].path, "/v1/seniors/me/interview/transcribe");
  assert.equal(h.calls[0].options.headers.Cookie, "session=test-session");
  assert.equal(h.calls[0].options.headers["Content-Type"], undefined);
  assert.equal(h.calls[0].options.body.get("questionCode"), "ROLE");
  assert.equal(h.calls[0].options.timeoutMs, 45000);
  assert.equal(
    (await uploadHarness({ payload: { text: "" } }).send(audioForm())).data
      .text,
    "",
  );
});
test("STT blocks missing authentication, invalid question and oversized recordings", async () => {
  const noAuth = uploadHarness({ session: null });
  assert.equal((await noAuth.send(audioForm())).error.status, 401);
  assert.equal(noAuth.calls.length, 0);
  const h = uploadHarness(),
    form = audioForm();
  form.set("questionCode", "UNKNOWN");
  assert.equal((await h.send(form)).error.status, 422);
  form.set("questionCode", "ROLE");
  form.set(
    "file",
    new File([new Uint8Array(MAX_AUDIO_BYTES + 1)], "too-big.webm"),
  );
  assert.equal((await h.send(form)).error.status, 413);
  assert.equal(h.calls.length, 0);
  for (const status of [403, 404, 415, 502, 504]) {
    const r = await uploadHarness({ status }).send(audioForm());
    assert.equal(r.error.status, status);
    if (status === 404) assert.equal(r.error.message.includes("배포"), false);
    assert.equal(JSON.stringify(r).includes("private"), false);
  }
});
test("absent or invalid response deadlines never fabricate expiry", () => {
  const now = Date.parse("2026-12-02T00:00:00Z");
  for (const value of [null, undefined, "invalid", "2026-02-30T00:00:00Z"])
    assert.equal(offerResponseExpired(value, now), false);
  assert.equal(offerResponseExpired("2026-12-01T23:59:59Z", now), true);
  assert.equal(offerResponseExpired("2026-12-02T00:00:01Z", now), false);
});
