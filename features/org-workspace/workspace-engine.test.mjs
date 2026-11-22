import test from "node:test";
import assert from "node:assert/strict";
import { createAgencyWorkspace, ORG_STORAGE_KEY } from "./workspace-engine.mjs";

function setup(storage) {
  return createAgencyWorkspace(null, { storage });
}
function run(app) {
  app.show("ORG-07");
  app.dispatch("runMatch", {
    "match-senior-S-101": true,
    "match-senior-S-102": true,
    "match-senior-S-103": true,
    "match-job-J-01": true,
    "match-job-J-02": true,
    "match-job-J-03": true,
  });
  assert.equal(app.getState().matchingFlow.stage, "checked");
  assert.equal(app.dispatch("optimizeMatch"), "");
  assert.equal(app.getState().matchingFlow.stage, "result");
}
function confirmAll(app) {
  for (const r of app.getState().matchResults.filter((r) => r.jobId)) {
    app.dispatch(`candidate:${r.seniorId}:${r.jobId}`);
    assert.equal(app.dispatch("confirmMatch"), "");
  }
  app.dispatch("approveMatch");
}
function future() {
  return new Date(Date.now() + 86400000 + 9 * 3600000)
    .toISOString()
    .slice(0, 16);
}

test("all 13 agency wireframe screens render with local seed records", () => {
  const app = setup();
  for (const id of [
    "ORG-LOGIN",
    "ORG-JOIN",
    "ORG-TERMS",
    "ORG-01",
    "ORG-02",
    "ORG-03",
    "ORG-04",
    "ORG-05",
    "ORG-06",
    "ORG-07",
    "ORG-08",
    "ORG-09",
    "ORG-SETTINGS",
  ]) {
    app.show(id);
    assert.ok(app.renderToString().length > 100, id);
  }
});
test("matching separates schedule mismatch and assigns feasible candidates", () => {
  const app = setup();
  run(app);
  const s = app.getState();
  assert.equal(s.matchResults.filter((r) => r.jobId).length, 2);
  assert.equal(s.matchResults.find((r) => r.seniorId === "S-102").jobId, null);
  assert.ok(
    s.matchingFlow.candidates
      .filter((c) => c.seniorId === "S-102")
      .every((c) => c.status === "INFEASIBLE"),
  );
});
test("individual review is required before approval and pending offers reserve capacity", () => {
  const app = setup();
  run(app);
  assert.match(app.dispatch("approveMatch"), /각 배치안을 확인/);
  assert.equal(app.getState().proposals.length, 0);
  confirmAll(app);
  assert.equal(app.getState().matchingFlow.stage, "approved");
  assert.equal(
    app.dispatch("sendMatchOffers", { "match-deadline": future() }),
    "전체 배치안을 전달하고 정원을 확보했습니다.",
  );
  assert.equal(app.getState().proposals.length, 2);
  assert.ok(app.getState().proposals.every((p) => p.status === "수락 대기"));
  assert.match(app.dispatch("resetMatch"), /보호/);
});
test("missing commute route stays review-needed and cannot be offered", () => {
  const app = setup();
  app.getState().profiles["S-101"].commuteEstimates = {};
  run(app);
  assert.equal(
    app.getState().matchResults.find((r) => r.seniorId === "S-101").jobId,
    null,
  );
  assert.ok(
    app
      .getState()
      .matchingFlow.candidates.filter((c) => c.seniorId === "S-101")
      .every((c) => c.status === "REVIEW"),
  );
});
test("excluding a combination recalculates the whole plan and clears confirmations", () => {
  const app = setup();
  run(app);
  const r = app.getState().matchResults.find((r) => r.jobId);
  app.dispatch(`candidate:${r.seniorId}:${r.jobId}`);
  app.dispatch("confirmMatch");
  app.dispatch(`candidate:${r.seniorId}:${r.jobId}`);
  app.dispatch("excludeMatch", {
    "match-reason-category": "통근 경로",
    "match-reason": "가상 경로 확인 결과 이동 제약",
  });
  assert.deepEqual(app.getState().matchingFlow.decisions, {});
  assert.ok(
    !app
      .getState()
      .matchResults.some(
        (x) => x.seniorId === r.seniorId && x.jobId === r.jobId,
      ),
  );
});
test("changing job conditions invalidates previously approved proposals", () => {
  const app = setup();
  run(app);
  confirmAll(app);
  app.getState().jobs[0].hours = "10~13시";
  assert.match(
    app.dispatch("sendMatchOffers", { "match-deadline": future() }),
    /변경/,
  );
  assert.equal(app.getState().proposals.length, 0);
});
test("job capacity and days validation prevents invalid saves; drafts survive reload", () => {
  const mem = new Map();
  const storage = {
    getItem: (k) => mem.get(k),
    setItem: (k, v) => mem.set(k, v),
  };
  const app = setup(storage);
  app.show("ORG-05");
  const count = app.getState().jobs.length;
  assert.match(
    app.dispatch("saveJob", {
      "job-title": "테스트",
      "job-tasks": "방문 안내",
      "job-region": "대전 중구",
      "job-hours": "09~12시",
      capacity: "1",
      occupied: "2",
      "job-days": ["월"],
    }),
    /필수 항목/,
  );
  assert.equal(app.getState().jobs.length, count);
  app.dispatch("draftJob", { "job-title": "작성 중인 안내 업무" });
  const restored = setup(storage);
  assert.equal(
    restored.getState().drafts["ORG-05"]["job-title"],
    "작성 중인 안내 업무",
  );
  assert.ok(mem.has(ORG_STORAGE_KEY));
});
test("storage failure rolls back a job save instead of reporting persisted success", () => {
  const storage = {
    getItem: () => null,
    setItem: () => {
      throw new Error("quota");
    },
  };
  const app = setup(storage);
  app.show("ORG-05");
  const count = app.getState().jobs.length;
  assert.match(
    app.dispatch("saveJob", {
      "job-title": "테스트",
      "job-tasks": "방문 안내",
      "job-region": "대전 중구",
      "job-program": "노인공익활동사업",
      "job-time": "오전",
      "job-hours": "09~12시",
      capacity: "1",
      occupied: "0",
      "job-days": ["월"],
    }),
    /저장하지 못/,
  );
  assert.equal(app.getState().jobs.length, count);
});
test("inquiry transitions enforce a hold reason and retain history", () => {
  const app = setup();
  const s = app.getState();
  s.authSessions.org = { signedIn: true };
  s.inquiries = [
    {
      id: "Q-1",
      status: "신규",
      at: new Date().toISOString(),
      company: "가상 기업",
      contactName: "가상 담당",
      phone: "01000000000",
      body: "안내 업무",
      history: [],
    },
  ];
  app.show("ORG-09");
  assert.match(app.dispatch("holdInquiry:Q-1"), /사유/);
  assert.equal(s.inquiries[0].status, "신규");
  app.dispatch("startInquiry:Q-1");
  app.dispatch("holdInquiry:Q-1", { "inquiry-hold-Q-1": "연락 일정 조율" });
  app.dispatch("resumeInquiry:Q-1");
  app.dispatch("completeInquiry:Q-1");
  assert.equal(s.inquiries[0].status, "완료");
  assert.equal(s.inquiries[0].history.length, 4);
});
test("user-entered profile text is escaped in agency details", () => {
  const app = setup();
  app.getState().profiles["S-101"].values.name = "<img src=x onerror=alert(1)>";
  app.show("ORG-03");
  assert.ok(app.renderToString().includes("&lt;img"));
  assert.ok(!app.renderToString().includes("<img src=x"));
});

test("valid job saves to detail and invalid occupied counts cannot overwrite it", () => {
  const app = setup();
  app.show("ORG-05");
  const form = {
    "job-title": "가상 안내 업무",
    "job-tasks": "방문객 안내",
    "job-region": "대전 중구",
    "job-program": "노인공익활동사업",
    "job-time": "오전",
    "job-hours": "09~12시",
    capacity: "2",
    occupied: "0",
    "job-days": ["월"],
  };
  assert.equal(
    app.dispatch("saveJob", form),
    "일자리 조건과 정원을 저장했습니다.",
  );
  const id = app.getState().selectedJob;
  assert.ok(app.renderToString().includes("가상 안내 업무"));
  app.dispatch("editJob");
  assert.match(
    app.dispatch("saveJob", { ...form, occupied: "3" }),
    /필수 항목/,
  );
  assert.equal(app.getState().jobs.find((j) => j.id === id).occupied, 0);
});

test("new and existing job drafts are isolated across direct routes and reload", () => {
  const mem = new Map(),
    storage = { getItem: (k) => mem.get(k), setItem: (k, v) => mem.set(k, v) };
  const app = setup(storage);
  app.updatePath("/org/jobs/new");
  app.dispatch("draftJob", { "job-title": "새 일자리 초안" });
  app.updatePath("/org/jobs/J-01/edit");
  app.dispatch("draftJob", { "job-title": "기존 일자리 수정 초안" });
  app.updatePath("/org/jobs/new");
  assert.equal(app.getState().editJob, null);
  assert.equal(app.getState().drafts["ORG-05"]["job-title"], "새 일자리 초안");
  const restored = createAgencyWorkspace(null, {
    storage,
    path: "/org/jobs/J-01/edit",
  });
  assert.equal(
    restored.getState().drafts["ORG-05"]["job-title"],
    "기존 일자리 수정 초안",
  );
});

test("browser back to a different senior does not apply another person’s admin draft", () => {
  const app = setup();
  app.updatePath("/org/talents/S-101");
  app.getState().drafts["ORG-03"] = { "selection-score": "12" };
  app.updatePath("/org/talents/S-102");
  assert.deepEqual(app.getState().drafts["ORG-03"], {});
  assert.ok(app.renderToString().includes("이순자"));
});
