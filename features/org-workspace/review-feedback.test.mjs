import test from "node:test";
import assert from "node:assert/strict";
import { createAgencyWorkspace } from "./workspace-engine.mjs";
import { recordSeniorChanges } from "./profile-history.mjs";
function memory() {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) || null,
    setItem: (k, v) => map.set(k, v),
  };
}
const create = (options = {}) => createAgencyWorkspace(null, options);
const number = "01000000000";

test("wrong org OTP counts 1–4; fifth invalidates and returns to green initial form", () => {
  const app = create({ path: "/org/login" });
  app.dispatch("auth-send-code", { phone: number });
  for (let i = 1; i < 5; i++)
    assert.equal(
      app.dispatch("auth-verify-code", { phone: number, otp: "000000" }),
      `인증번호가 맞지 않아요. (${i}/5회)`,
    );
  assert.equal(
    app.dispatch("auth-verify-code", { phone: number, otp: "000000" }),
    "5회 실패하여 인증번호가 무효화되었습니다. 다시 받아주세요.",
  );
  let html = app.renderToString();
  assert.ok(!html.includes("인증번호 6자리"));
  assert.match(html, /data-action="auth-send-code"/);
  assert.ok(!html.includes("인증번호 다시 받기"));
  assert.equal(app.getState().orgChallenges.login.sentAt, 0);
  app.dispatch("auth-verify-code", { phone: number, otp: "123456" });
  assert.equal(app.getState().orgChallenges.login.verified, false);
  app.dispatch("auth-send-code", { phone: number });
  assert.equal(app.getState().orgChallenges.login.failures, 0);
  assert.ok(app.renderToString().includes("인증번호 6자리"));
});
test("expired org OTP also removes OTP controls and preserves entered phone", () => {
  const app = create({ path: "/org/login" });
  app.dispatch("auth-send-code", { phone: number });
  app.getState().orgChallenges.login.sentAt = Date.now() - 181000;
  assert.match(
    app.dispatch("auth-verify-code", { phone: number, otp: "123456" }),
    /만료/,
  );
  assert.ok(!app.renderToString().includes("인증번호 6자리"));
  assert.ok(app.renderToString().includes(number));
});
test("joining never inherits the login challenge; terms back retains join verification", () => {
  const storage = memory(),
    app = create({ storage, path: "/org/login" });
  app.dispatch("auth-send-code", { phone: number });
  const join = create({ storage, path: "/org/join" });
  assert.ok(!join.renderToString().includes("인증번호 6자리"));
  assert.ok(!join.renderToString().includes("본인 인증 완료"));
  join.dispatch("auth-send-code", {
    phone: number,
    organization: "가상 기관",
    name: "가상 담당",
  });
  join.dispatch("auth-verify-code", { phone: number, otp: "123456" });
  assert.ok(join.renderToString().includes("본인 인증 완료"));
  join.dispatch("auth-join-next", {
    organization: "가상 기관",
    name: "가상 담당",
  });
  join.updatePath("/org/join");
  const back = create({ storage, path: "/org/join" });
  assert.ok(back.renderToString().includes("본인 인증 완료"));
  const fresh = create({ storage, path: "/org/join" });
  assert.ok(!fresh.renderToString().includes("본인 인증 완료"));
});
test("opening a senior always chooses work profile and privacy is the last source row", () => {
  const app = create();
  app.getState().orgTab = "행정·선발";
  app.dispatch("senior:S-101");
  assert.equal(app.getState().orgTab, "업무 프로필");
  app.getState().orgTab = "제출서류·출처";
  const html = app.renderToString(),
    table = html.slice(0, html.indexOf("</tbody>"));
  assert.ok(
    table.lastIndexOf("[필수] 개인정보 이용에 동의합니다") >
      table.lastIndexOf("집·동네에서 해온 일과 역할"),
  );
});

test("real agency entry is guarded while its isolated data model remains testable", () => {
  const app = create({ enforceAuth: true, path: "/org" });
  assert.match(app.renderToString(), /중개기관 로그인/);
  assert.doesNotMatch(app.renderToString(), /오늘 확인할 업무/);
});
test("fixed public sharing does not widen legacy partial consent", async () => {
  const { publicProfileShared } = await import("./profile-history.mjs");
  assert.equal(
    publicProfileShared({ publicFields: ["경력·경험 요약"] }),
    false,
  );
  assert.equal(
    publicProfileShared({
      publicFields: ["경력·경험 요약", "업무 역량", "희망 근무조건"],
    }),
    true,
  );
  assert.equal(
    publicProfileShared({
      publicShared: false,
      publicFields: ["경력·경험 요약", "업무 역량", "희망 근무조건"],
    }),
    false,
  );
});

test("profile edits do not produce audit events; consent changes still do", () => {
  const before = { answers: { story_1: "이전" }, publicFields: [] };
  assert.deepEqual(
    recordSeniorChanges(before, { ...before, answers: { story_1: "수정" } }),
    [],
  );
  const history = recordSeniorChanges(before, {
    ...before,
    privacyAt: "2026-11-28T00:00:00Z",
  });
  assert.equal(history.length, 1);
  assert.equal(history[0].key, "privacyAt");
});

test("senior saved answers sync across screens without recreating retired audit history", () => {
  const storage = memory();
  storage.setItem(
    "jobdam:demo:senior-webapp:v1",
    JSON.stringify({
      answers: { name: "가상 본인", story_1: "저장한 새 이야기" },
      phone: number,
      interviewSaved: true,
      termsAt: "2026-11-28",
      profileHistory: [
        {
          id: "old-audit",
          key: "answers.story_1",
          before: "이전",
          after: "저장한 새 이야기",
        },
      ],
    }),
  );
  const app = create({ storage, path: "/org/talents/S-SELF" });
  assert.match(app.renderToString(), /저장한 새 이야기/);
  assert.equal(app.getState().consent, false);
  assert.deepEqual(app.getState().profiles["S-SELF"].history, []);
});
