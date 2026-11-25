import test from "node:test";
import assert from "node:assert/strict";
import { createAgencyWorkspace } from "./workspace-engine.mjs";
import {
  recordSeniorChanges,
  auditProfiles,
  profileSnapshot,
  SENIOR_STORAGE_KEY,
} from "./profile-history.mjs";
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
test("incomplete preview leaves saved real profile unchanged and can be closed", () => {
  const app = create();
  app.dispatch("senior:S-101");
  const before = structuredClone(app.getState().profiles["S-101"]);
  app.dispatch("previewIncomplete");
  const html = app.renderToString();
  assert.ok(!html.includes('aria-valuenow="100"'));
  assert.match(html, /미완료 화면 예시입니다/);
  app.dispatch("saveAdministration", { "selection-score": "0" });
  assert.deepEqual(app.getState().profiles["S-101"], before);
  app.dispatch("closeProfilePreview");
  assert.ok(app.renderToString().includes('aria-valuenow="100"'));
  const direct = create({ path: "/org/talents/demo-incomplete" });
  assert.match(direct.renderToString(), /미완료 화면 예시입니다/);
});
test("new matching entry starts at step one while returning from recommendation preserves the plan", () => {
  const app = create();
  app.getState().matchingFlow = {
    stage: "result",
    round: 1,
    decisions: {},
    exclusions: [],
    holds: [],
    ids: [],
    jobIds: [],
    candidates: [],
    runs: [],
  };
  app.updatePath("/org/matching");
  assert.equal(app.getState().matchingFlow.stage, "setup");
  app.getState().matchingFlow.stage = "result";
  app.show("ORG-08");
  app.updatePath("/org/matching");
  assert.equal(app.getState().matchingFlow.stage, "result");
  app.getState().matchingFlow.stage = "offered";
  const offered = create({ savedState: app.getState(), path: "/org/matching" });
  assert.equal(offered.getState().matchingFlow.stage, "offered");
});
test("committed story, optional fields and deletion have history; drafts do not", () => {
  const before = {
    answers: { story_1: "집에서 요리" },
    experiences: [],
    phone: number,
  };
  const first = {
    ...before,
    answers: { story_1: "동네 급식 봉사", custom: "새 항목" },
  };
  first.profileHistory = recordSeniorChanges(before, first);
  assert.equal(first.profileHistory.length, 2);
  assert.ok(
    first.profileHistory.some(
      (h) =>
        h.key === "answers.story_1" &&
        h.before === "집에서 요리" &&
        h.after === "동네 급식 봉사",
    ),
  );
  assert.equal(
    recordSeniorChanges(first, {
      ...first,
      draft: { story_1: "아직 저장하지 않음" },
    }).length,
    2,
  );
  assert.ok(
    recordSeniorChanges(first, { ...first, answers: {} }).some(
      (h) => h.key === "answers.story_1" && h.after === "",
    ),
  );
});
test("all agency profile changes are audited, including repeated A→B transitions", () => {
  const app = create(),
    p = app.getState().profiles["S-101"];
  for (const text of ["B", "A", "B"]) {
    const baseline = profileSnapshot(app.getState().profiles);
    p.values.story = text;
    p.agency.details[0] = text;
    auditProfiles(baseline, app.getState().profiles, (k) => k);
  }
  assert.equal(p.history.filter((h) => h.key === "story").length, 3);
  assert.equal(p.history.filter((h) => h.key === "agency.details.0").length, 3);
});
test("senior committed stories sync to own agency profile, including all old audit IDs, without public consent", () => {
  const storage = memory(),
    initial = {
      answers: { name: "가상 본인", story_1: "이전 이야기" },
      phone: number,
      interviewSaved: true,
      experiences: [],
      termsAt: "2026-11-24T00:00:00Z",
    };
  const next = {
    ...initial,
    answers: { ...initial.answers, story_1: "새로운 이야기" },
  };
  next.profileHistory = recordSeniorChanges(initial, next);
  storage.setItem(SENIOR_STORAGE_KEY, JSON.stringify(next));
  const app = create({ storage, path: "/org/talents/S-SELF" });
  assert.match(app.renderToString(), /새로운 이야기/);
  assert.equal(app.getState().consent, false);
  const p = app.getState().profiles["S-SELF"];
  assert.ok(p.history.some((h) => h.id === next.profileHistory[0].id));
  const reloaded = create({ storage, path: "/org/talents/S-SELF" });
  assert.equal(
    reloaded.getState().profiles["S-SELF"].history.length,
    p.history.length,
  );
  const business = create({ storage, audience: "business", path: "/business" });
  assert.ok(!business.renderToString().includes("가상 본인"));
  assert.ok(!business.renderToString().includes("새로운 이야기"));
});
test("history view retains more than eight records", () => {
  const app = create();
  app.dispatch("senior:S-101");
  const p = app.getState().profiles["S-101"];
  p.history = Array.from({ length: 12 }, (_, i) => ({
    key: "story",
    before: String(i),
    after: String(i + 1),
    at: "2026-11-24T00:00:00Z",
  }));
  app.getState().orgTab = "제출서류·출처";
  assert.match(app.renderToString(), /변경·확인 이력.*\(12\)/);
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
