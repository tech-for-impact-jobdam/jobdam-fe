import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  createSeniorAuth,
  SESSION_COOKIE,
  SIGNUP_COOKIE,
} from "../features/auth/senior-service.ts";
import { challengeRemaining } from "../features/auth/contracts.ts";
const originalFetch = globalThis.fetch;
const originalBase = process.env.BE_BASE_URL,
  originalKey = process.env.DEV_API_KEY;
afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const [key, value] of [
    ["BE_BASE_URL", originalBase],
    ["DEV_API_KEY", originalKey],
  ])
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
});
function setup(reply, initial = {}, role = "SENIOR") {
  process.env.BE_BASE_URL = "https://example.test/api";
  process.env.DEV_API_KEY = "a".repeat(64);
  const values = new Map(Object.entries(initial)),
    written = [],
    calls = [];
  const cookies = {
    get: (name) => (values.has(name) ? { value: values.get(name) } : undefined),
    set(name, value, options) {
      written.push({ name, value, options });
      if (options.maxAge === 0) values.delete(name);
      else values.set(name, value);
    },
  };
  globalThis.fetch = async (url, options) => {
    calls.push({
      url: url.href,
      ...options,
      json: options.body ? JSON.parse(options.body) : undefined,
    });
    return reply(url, options);
  };
  return {
    app: createSeniorAuth(cookies, undefined, role),
    values,
    written,
    calls,
  };
}
const challenge = {
  phoneVerificationId: "2041",
  expiresAt: "2026-11-25T12:03:00Z",
  resendAvailableAt: "2026-11-25T12:01:00Z",
};
test("시니어 발송은 고정된 역할과 전화번호만 보내고 최신 ID와 서버 시각을 반환한다", async () => {
  const { app, calls, values } = setup(
    () => Response.json({ ...challenge, code: "secret-otp" }, { status: 201 }),
    { [SIGNUP_COOKIE]: "old-proof" },
  );
  const result = await app.send({
    phone: "01000000000",
    role: "BUSINESS",
    authType: "SIGNUP",
    extra: "ignore",
  });
  assert.deepEqual(result, { ok: true, data: challenge });
  assert.equal(calls[0].url, "https://example.test/v1/auth/otp-challenges");
  assert.deepEqual(calls[0].json, { phone: "01000000000", role: "SENIOR" });
  assert.equal(calls[0].headers.get("X-Dev-Api-Key"), "a".repeat(64));
  assert.equal(values.has(SIGNUP_COOKIE), false);
  assert.equal(JSON.stringify(result).includes("secret-otp"), false);
});
test("발송 실패는 이전 가입 증명을 지우거나 성공 타이머를 만들지 않는다", async () => {
  const { app, values } = setup(() => Response.json({}, { status: 503 }), {
    [SIGNUP_COOKIE]: "previous-proof",
  });
  assert.equal((await app.send({ phone: "01000000000" })).ok, false);
  assert.equal(values.get(SIGNUP_COOKIE), "previous-proof");
});
for (const completed of [false, true])
  test(
    "기존 회원 로그인은 세션을 HttpOnly 쿠키에만 저장하고 서버 프로필 분기를 유지한다 " +
      completed,
    async () => {
      const { app, calls, written } = setup(() =>
        Response.json({
          result: "SIGNED_IN",
          initialProfileCompleted: completed,
          sessionId: "opaque-session",
        }),
      );
      const result = await app.verify({
        phoneVerificationId: "2041",
        code: "012345",
        sessionId: "forged",
      });
      assert.deepEqual(result, {
        ok: true,
        data: { result: "SIGNED_IN" },
      });
      assert.deepEqual(calls[0].json, {
        phoneVerificationId: "2041",
        code: "012345",
      });
      assert.deepEqual(written[0], {
        name: SESSION_COOKIE,
        value: "opaque-session",
        options: { httpOnly: true, secure: true, sameSite: "lax", path: "/" },
      });
      assert.equal(written[1].name, SIGNUP_COOKIE);
      assert.equal(written[1].options.maxAge, 0);
      assert.equal(JSON.stringify(result).includes("opaque-session"), false);
    },
  );
test("미가입자는 24시간 가입 쿠키만 받고 아직 로그인되지 않는다", async () => {
  const { app, written, values } = setup(() =>
    Response.json({
      result: "REGISTRATION_REQUIRED",
      signupToken: "signup-proof",
    }),
  );
  assert.deepEqual(
    await app.verify({ phoneVerificationId: "2041", code: "012345" }),
    { ok: true, data: { result: "REGISTRATION_REQUIRED" } },
  );
  assert.equal(values.has(SESSION_COOKIE), false);
  assert.equal(written[0].name, SESSION_COOKIE);
  assert.equal(written[0].options.maxAge, 0);
  assert.equal(written[1].name, SIGNUP_COOKIE);
  assert.equal(written[1].options.maxAge, 86400);
  assert.equal(written[0].options.httpOnly, true);
});
const registration = {
  name: "가상 회원",
  consents: { terms: true, privacy: true },
  idempotencyKey: "12345678-1234-4234-8234-123456789abc",
};
test("가입은 브라우저의 위조 증명을 무시하고 쿠키의 증명과 동일 요청 키를 BE에 보낸다", async () => {
  const { app, calls, values } = setup(
    () => Response.json({ sessionId: "new-session" }, { status: 201 }),
    { [SIGNUP_COOKIE]: "cookie-proof" },
  );
  const result = await app.register({
    ...registration,
    signupToken: "forged",
    phone: "forged",
  });
  assert.deepEqual(result, { ok: true, data: null });
  assert.equal(
    calls[0].url,
    "https://example.test/v1/seniors/auth/registrations",
  );
  assert.deepEqual(calls[0].json, {
    name: "가상 회원",
    consents: { terms: true, privacy: true },
  });
  assert.equal(calls[0].headers.get("Cookie"), SIGNUP_COOKIE + "=cookie-proof");
  assert.equal(
    calls[0].headers.get("Idempotency-Key"),
    registration.idempotencyKey,
  );
  assert.equal(values.get(SESSION_COOKIE), "new-session");
  assert.equal(values.has(SIGNUP_COOKIE), false);
});
test("가입 증명 없이 가입을 요청하면 서버를 호출하지 않는다", async () => {
  const { app, calls } = setup(() => {
    throw Error("must not call");
  });
  const result = await app.register(registration);
  assert.equal(result.error.code, "SIGNUP_VERIFICATION_INVALIDATED");
  assert.equal(calls.length, 0);
});
test("이름과 필수 동의가 없으면 증명을 소비하지 않고 요청을 막는다", async () => {
  const { app, calls, values } = setup(
    () => {
      throw Error("must not call");
    },
    { [SIGNUP_COOKIE]: "proof" },
  );
  for (const input of [
    { ...registration, name: " " },
    { ...registration, consents: { terms: true, privacy: false } },
  ])
    assert.equal((await app.register(input)).error.code, "VALIDATION_FAILED");
  assert.equal(calls.length, 0);
  assert.equal(values.get(SIGNUP_COOKIE), "proof");
});
test("가입 결과를 못 받은 뒤 재시도하면 같은 요청 키와 증명을 유지한다", async () => {
  let first = true;
  const { app, calls, values } = setup(
    () => {
      if (first) {
        first = false;
        throw Error("network");
      }
      return Response.json({ sessionId: "retry-session" }, { status: 201 });
    },
    { [SIGNUP_COOKIE]: "proof" },
  );
  assert.equal((await app.register(registration)).ok, false);
  assert.equal(values.get(SIGNUP_COOKIE), "proof");
  assert.equal((await app.register(registration)).ok, true);
  assert.equal(
    calls[0].headers.get("Idempotency-Key"),
    calls[1].headers.get("Idempotency-Key"),
  );
});
test("만료된 가입 증명은 지우고 새 인증을 안내한다", async () => {
  const { app, values } = setup(
    () =>
      Response.json(
        { code: "SIGNUP_VERIFICATION_INVALIDATED" },
        { status: 410 },
      ),
    { [SIGNUP_COOKIE]: "expired" },
  );
  assert.equal(
    (await app.register(registration)).error.code,
    "SIGNUP_VERIFICATION_INVALIDATED",
  );
  assert.equal(values.has(SIGNUP_COOKIE), false);
});
for (const data of [
  { result: "UNKNOWN", sessionId: "secret" },
  {
    result: "SIGNED_IN",
    initialProfileCompleted: false,
    sessionId: "bad\r\nvalue",
  },
  { result: "REGISTRATION_REQUIRED" },
])
  test(
    "명세와 다른 인증 성공 응답으로는 로그인하지 않는다 " +
      JSON.stringify(data),
    async () => {
      const { app, written } = setup(() => Response.json(data));
      assert.equal(
        (await app.verify({ phoneVerificationId: "2041", code: "012345" })).ok,
        false,
      );
      assert.equal(written.length, 0);
    },
  );
test("인증 실패는 문서의 코드로 분기하고 서버 원문·토큰·키를 화면에 노출하지 않는다", async () => {
  const { app } = setup(() =>
    Response.json(
      {
        code: "OTP_INVALID",
        message: "secret token internal",
        details: { secret: "secret-data" },
        requestId: "private",
      },
      { status: 422 },
    ),
  );
  const result = await app.verify({
    phoneVerificationId: "2041",
    code: "000000",
  });
  assert.equal(result.error.code, "OTP_INVALID");
  assert.equal(JSON.stringify(result).includes("secret"), false);
  assert.equal(JSON.stringify(result).includes("private"), false);
});
test("429 재발송 시각만 안전하게 전달하고 서버 미배포 404를 로그인 성공으로 바꾸지 않는다", async () => {
  let limited = true;
  const { app, written } = setup(() =>
    limited
      ? Response.json(
          {
            code: "OTP_RESEND_TOO_SOON",
            details: {
              resendAvailableAt: challenge.resendAvailableAt,
              token: "secret",
            },
          },
          { status: 429 },
        )
      : new Response("not deployed", { status: 404 }),
  );
  const result = await app.send({ phone: "01000000000" });
  assert.equal(
    result.error.resendAvailableAt,
    challenge.resendAvailableAt.replace("Z", ".000Z"),
  );
  limited = false;
  assert.equal(
    (await app.send({ phone: "01000000000" })).error.code,
    "AUTH_UNAVAILABLE",
  );
  assert.equal(written.length, 0);
});
test("화면 타이머는 클라이언트 시작 시각 대신 서버 만료·재발송 시각으로 계산한다", () => {
  const t = {
    ...challenge,
    expiresAt: "2026-11-25T21:03:00+09:00",
    resendAvailableAt: "2026-11-25T21:01:00+09:00",
  };
  assert.deepEqual(challengeRemaining(t, Date.parse("2026-11-25T12:00:30Z")), {
    valid: 150,
    resend: 30,
  });
  assert.deepEqual(challengeRemaining(t, Date.parse("2026-11-25T12:04:00Z")), {
    valid: 0,
    resend: 0,
  });
});

test("현재 시니어 응답 sessionId만으로 로그인하며 프로필 완성을 만들어내지 않는다", async () => {
  const { app, values } = setup(
    () => Response.json({ sessionId: "opaque-session" }),
    { [SIGNUP_COOKIE]: "old-proof" },
  );
  assert.deepEqual(
    await app.verify({ phoneVerificationId: "42", code: "020718" }),
    { ok: true, data: { result: "SIGNED_IN" } },
  );
  assert.equal(values.get(SESSION_COOKIE), "opaque-session");
  assert.equal(values.has(SIGNUP_COOKIE), false);
});
test("신규 가입 분기는 이전 로그인 세션을 지운다", async () => {
  const { app, values } = setup(
    () =>
      Response.json({
        result: "REGISTRATION_REQUIRED",
        signupToken: "new-proof",
      }),
    { [SESSION_COOKIE]: "old-session" },
  );
  await app.verify({ phoneVerificationId: "42", code: "020718" });
  assert.equal(values.has(SESSION_COOKIE), false);
  assert.equal(values.get(SIGNUP_COOKIE), "new-proof");
});
test("가입 이름은 최신 명세의 50자 제한을 따른다", async () => {
  const { app, calls } = setup(
    () => {
      throw Error("must not call");
    },
    { [SIGNUP_COOKIE]: "proof" },
  );
  assert.equal(
    (await app.register({ ...registration, name: "가".repeat(51) })).error.code,
    "VALIDATION_FAILED",
  );
  assert.equal(calls.length, 0);
});
test("시니어 예약 번호는 키 없는 내부 배포에서도 FE를 통과하며 다른 역할 번호는 차단한다", async () => {
  const { app, calls } = setup(() => Response.json(challenge, { status: 201 }));
  assert.equal((await app.send({ phone: "00000001002" })).ok, true);
  assert.equal((await app.send({ phone: "00000001102" })).ok, true);
  assert.equal((await app.send({ phone: "00000002002" })).ok, false);
  process.env.BE_BASE_URL = "http://backend:4000/api";
  delete process.env.DEV_API_KEY;
  assert.equal((await app.send({ phone: "00000001002" })).ok, true);
  assert.equal(calls.length, 3);
  assert.equal(calls[2].headers.get("X-Dev-Api-Key"), null);
});
test("가입 미리보기 409는 정상 가입으로 오인하지 않고 안내하며 재시도 증명을 유지한다", async () => {
  const { app, values } = setup(
    () => Response.json({ code: "DEV_SIGNUP_PREVIEW" }, { status: 409 }),
    { [SIGNUP_COOKIE]: "preview-proof" },
  );
  const result = await app.register(registration);
  assert.equal(result.error.code, "DEV_SIGNUP_PREVIEW");
  assert.equal(values.has(SESSION_COOKIE), false);
  assert.equal(values.get(SIGNUP_COOKIE), "preview-proof");
});
for (const status of [204, 401, 503])
  test(`세션 조회 ${status}를 본문 파싱 없이 판별하고 쿠키를 명시적으로 전달한다`, async () => {
    const { app, calls, written } = setup(
      () => new Response(null, { status }),
      { [SESSION_COOKIE]: "opaque-session" },
    );
    const result = await app.session();
    assert.equal(calls[0].url, "https://example.test/v1/auth/session");
    assert.equal(
      calls[0].headers.get("Cookie"),
      SESSION_COOKIE + "=opaque-session",
    );
    assert.equal(written.length, 0); // Server Component reads must not mutate cookies.
    if (status === 503) assert.equal(result.ok, false);
    else assert.deepEqual(result, { ok: true, data: status === 204 });
  });
for (const status of [204, 401, 503])
  test(`로그아웃 ${status}: 서버 폐기 확인 후에만 로컬 증명을 지운다`, async () => {
    const { app, calls, values } = setup(() => new Response(null, { status }), {
      [SESSION_COOKIE]: "opaque-session",
      [SIGNUP_COOKIE]: "proof",
    });
    const result = await app.logout();
    assert.equal(calls[0].method, "DELETE");
    assert.equal(
      calls[0].headers.get("Cookie"),
      SESSION_COOKIE + "=opaque-session",
    );
    assert.equal(result.ok, status !== 503);
    assert.equal(values.has(SESSION_COOKIE), status === 503);
    assert.equal(values.has(SIGNUP_COOKIE), status === 503);
  });
test("세션 없는 조회와 로그아웃은 BE를 호출하지 않는다", async () => {
  const { app, calls } = setup(() => {
    throw Error("must not call");
  });
  assert.deepEqual(await app.session(), { ok: true, data: false });
  assert.deepEqual(await app.logout(), { ok: true, data: null });
  assert.equal(calls.length, 0);
});

for (const [role, prefix] of [
  ["SENIOR", "1"],
  ["ORG_STAFF", "2"],
  ["BUSINESS", "3"],
]) {
  test(`${role}: 모든 팀 예약 슬롯만 허용하고 OTP·역할 검증을 유지한다`, async () => {
    const { app, calls } = setup(
      () => Response.json(challenge, { status: 201 }),
      {},
      role,
    );
    process.env.BE_BASE_URL = "http://backend:4000/api";
    delete process.env.DEV_API_KEY;
    for (const group of ["0", "1"])
      for (let slot = 0; slot < 10; slot++)
        assert.equal(
          (
            await app.send({
              phone: `0000000${prefix}${group}0${slot}`,
              authType: "LOGIN",
            })
          ).ok,
          true,
        );
    for (const phone of [
      "00000000000",
      `0000000${prefix}202`,
      "01112345678",
      "0101234",
      "000000010020",
      ...["1", "2", "3"]
        .filter((p) => p !== prefix)
        .map((p) => `0000000${p}002`),
    ])
      assert.equal((await app.send({ phone, authType: "LOGIN" })).ok, false);
    assert.equal(calls.length, 20);
    assert.ok(calls.every((call) => call.json.role === role));
  });
}

for (const [role, path] of [
  ["ORG_STAFF", "/v1/org/me"],
  ["BUSINESS", "/v1/business/me"],
]) {
  for (const status of [200, 401, 403, 503]) {
    test(`${role} entry checks its role account: ${status}`, async () => {
      const { app, calls, written, values } = setup(
        (url) =>
          new Response(null, {
            status: url.pathname === "/v1/auth/session" ? 204 : status,
          }),
        { [SESSION_COOKIE]: "existing-session" },
      );
      const result = await app.session(role);
      assert.equal(calls.length, 2);
      assert.equal(calls[1].url, "https://example.test" + path);
      assert.equal(
        calls[1].headers.get("Cookie"),
        SESSION_COOKIE + "=existing-session",
      );
      assert.equal(written.length, 0);
      assert.equal(values.get(SESSION_COOKIE), "existing-session");
      if (status === 503) assert.equal(result.ok, false);
      else assert.deepEqual(result, { ok: true, data: status === 200 });
    });
  }
  test(`${role} entry does not probe roles for an invalid session`, async () => {
    const { app, calls } = setup(() => new Response(null, { status: 401 }), {
      [SESSION_COOKIE]: "expired",
    });
    assert.deepEqual(await app.session(role), { ok: true, data: false });
    assert.equal(calls.length, 1);
  });
}
