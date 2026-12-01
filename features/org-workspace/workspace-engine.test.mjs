import test from "node:test";
import assert from "node:assert/strict";
import { createAgencyWorkspace, ORG_STORAGE_KEY } from "./workspace-engine.mjs";

function setup(storage) {
  return createAgencyWorkspace(null, { storage });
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
      "job-type": "유형1",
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
  app.dispatch("draftJob", {
    "job-type": "유형1",
    "job-title": "작성 중인 안내 업무",
  });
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
      "job-type": "유형1",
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
    "job-type": "유형1",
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
  app.dispatch("draftJob", {
    "job-type": "유형1",
    "job-title": "새 일자리 초안",
  });
  app.updatePath("/org/jobs/J-01/edit");
  app.dispatch("draftJob", {
    "job-type": "유형1",
    "job-title": "기존 일자리 수정 초안",
  });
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

function selectFew(app) {
  app.show("ORG-07");
  app.dispatch("clearAllMatchSeniors");
  app.dispatch("clearAllMatchJobs");
  app.dispatch("runMatch", {
    "match-senior-S-101": true,
    "match-senior-S-104": true,
    "match-job-J-01": true,
  });
  assert.equal(app.getState().matchingFlow.stage, "checked");
  app.dispatch("optimizeMatch");
  assert.equal(app.getState().matchingFlow.stage, "result");
}
test("one shared dataset has 1000 seniors, 25 jobs, 750 places and 10-row pages", () => {
  const app = setup(),
    s = app.getState();
  assert.equal(Object.keys(s.profiles).length, 1001); // includes the unsigned-in self draft
  assert.equal(s.jobs.length, 25);
  assert.equal(
    s.jobs.reduce((n, j) => n + j.capacity, 0),
    750,
  );
  assert.deepEqual(
    [1, 2, 3].map(
      (n) =>
        Object.values(s.profiles).filter(
          (p) => p.participationType === `유형${n}`,
        ).length,
    ),
    [400, 400, 200],
  );
  app.show("ORG-02");
  assert.match(app.renderToString(), /1000명 중 1–10명/);
  assert.match(app.renderToString(), /1 \/ 100 페이지/);
  app.dispatch("seniorPoolPage:2");
  app.dispatch("senior:S-111");
  app.updatePath("/org/talents");
  assert.match(app.renderToString(), /11–20명/);
  app.show("ORG-04");
  app.dispatch("jobPoolPage:3");
  assert.match(app.renderToString(), /25곳 중 21–25곳/);
  app.dispatch("searchOrgJobs", { "org-job-type": "유형2" });
  assert.match(app.renderToString(), /10곳 중 1–10곳/);
});
test("type switching preserves selections and search separately across reload", () => {
  const m = new Map(),
    storage = { getItem: (k) => m.get(k), setItem: (k, v) => m.set(k, v) },
    app = setup(storage);
  app.show("ORG-07");
  app.dispatch("clearAllMatchSeniors");
  app.dispatch("matchSetupPage:2", { "match-senior-S-101": true });
  app.dispatch("matchingType:유형2");
  assert.match(app.renderToString(), /400명 선택됨/);
  app.dispatch("clearAllMatchSeniors");
  app.dispatch("matchingType:유형1");
  assert.match(app.renderToString(), /1명 선택됨/);
  assert.match(app.renderToString(), /2 \/ 40 페이지/);
  const reload = createAgencyWorkspace(null, {
    storage,
    path: "/org/matching",
  });
  assert.match(reload.renderToString(), /1명 선택됨/);
  assert.match(reload.renderToString(), /2 \/ 40 페이지/);
});
test("bulk matching checks all 400 and assigns 300; confirmation covers the full plan", () => {
  const app = setup();
  app.show("ORG-07");
  app.dispatch("selectAllMatchSeniors");
  app.dispatch("selectAllMatchJobs");
  app.dispatch("runMatch");
  const s = app.getState();
  assert.equal(s.matchingFlow.ids.length, 400);
  assert.equal(s.matchingFlow.candidates.length, 4000);
  assert.ok(
    s.matchingFlow.candidates.every((c) =>
      ["FEASIBLE", "INFEASIBLE"].includes(c.status),
    ),
  );
  app.dispatch("optimizeMatch");
  assert.equal(s.matchResults.length, 400);
  assert.equal(s.matchResults.filter((r) => r.jobId).length, 300);
  assert.match(app.dispatch("approveMatch"), /확인 완료/);
  app.dispatch("confirmMatchPlan");
  app.dispatch("approveMatch");
  assert.equal(s.matchingFlow.stage, "approved");
  const deadline = new Date(Date.now() + 86400000 + 9 * 3600000)
    .toISOString()
    .slice(0, 16);
  app.dispatch("sendMatchOffers", { "match-deadline": deadline });
  assert.equal(s.proposals.length, 300);
  assert.ok(s.proposals.every((p) => p.type === "유형1" && !p.history));
  assert.match(app.dispatch("resetMatch"), /보호/);
});
test("optional information never affects matching and recomputation clears whole-plan confirmation", () => {
  const app = setup();
  selectFew(app);
  const s = app.getState(),
    before = structuredClone(s.matchResults);
  s.profiles["S-101"].values.story = "선택 이야기 변경";
  s.profiles["S-101"].commuteEstimates = {};
  app.dispatch("recomputeMatch");
  assert.deepEqual(s.matchResults, before);
  app.dispatch("confirmMatchPlan");
  assert.equal(s.matchingFlow.planConfirmed, true);
  app.dispatch("recomputeMatch");
  assert.equal(s.matchingFlow.planConfirmed, false);
  const r = s.matchResults.find((r) => r.jobId);
  app.dispatch(`candidate:${r.seniorId}:${r.jobId}`);
  app.dispatch("excludeMatch", {
    "match-reason-category": "SCHEDULE",
  });
  assert.deepEqual(s.matchResults, before);
  assert.equal(s.matchingFlow.exclusionsPending, true);
  assert.equal(s.matchingFlow.planConfirmed, false);
  app.show("ORG-07");
  assert.match(app.dispatch("confirmMatchPlan"), /재계산/);
  app.dispatch("recomputeMatch");
  assert.ok(
    !s.matchResults.some(
      (x) => x.seniorId === r.seniorId && x.jobId === r.jobId,
    ),
  );
  assert.equal(s.matchingFlow.exclusionsPending, false);
});
test("legacy hold inquiries migrate to processing and retain body/current memo only", () => {
  const base = setup().getState();
  base.inquiries = [
    {
      id: "Q-1",
      status: "HOLD",
      body: "원문",
      memo: "현재 메모",
      holdReason: "지난 사유",
      history: [{ status: "HOLD" }],
    },
  ];
  const app = createAgencyWorkspace(null, { savedState: base });
  const q = app.getState().inquiries[0];
  assert.equal(q.status, "처리 중");
  assert.equal(q.body, "원문");
  assert.equal(q.memo, "현재 메모");
  assert.equal(q.history, undefined);
  app.getState().authSessions.org = { signedIn: true };
  app.show("ORG-09");
  assert.doesNotMatch(app.renderToString(), /보류|처리 이력/);
  app.dispatch("completeInquiry:Q-1");
  assert.equal(q.status, "완료");
  assert.equal(q.history, undefined);
});
test("packed storage restores the full dataset, edited records, candidates and approved plan", () => {
  const m = new Map(),
    storage = { getItem: (k) => m.get(k), setItem: (k, v) => m.set(k, v) },
    app = setup(storage);
  selectFew(app);
  app.dispatch("confirmMatchPlan");
  app.dispatch("approveMatch");
  const reload = createAgencyWorkspace(null, {
      storage,
      path: "/org/matching",
    }),
    s = reload.getState();
  assert.equal(Object.keys(s.profiles).length, 1001);
  assert.equal(s.matchingFlow.stage, "approved");
  reload.renderToString();
  assert.equal(s.matchingFlow.candidates.length, 2);
  assert.match(reload.renderToString(), /일괄 제안/);
  assert.ok(m.get(ORG_STORAGE_KEY).length < 1_000_000);
});
test("required progress is 32 rows and non-consent histories and tie order are retired", () => {
  const base = setup().getState(),
    p = base.profiles["S-101"];
  p.agency.tieRank = 2;
  p.history.push({ key: "story", before: "A", after: "B" });
  const app = createAgencyWorkspace(null, {
    savedState: base,
    path: "/org/talents/S-101",
  });
  app.getState().orgTab = "행정·선발";
  assert.doesNotMatch(app.renderToString(), /동점 처리/);
  assert.equal(app.getState().profiles["S-101"].agency.tieRank, undefined);
  app.getState().orgTab = "업무 프로필";
  const html = app.renderToString();
  assert.doesNotMatch(html, /수정 이력|변경·확인 이력/);
  assert.equal(app.getState().profiles["S-101"].history.length, 1);
});

test("official score precedes fit and each type keeps its own approved plan", () => {
  const app = setup();
  selectFew(app);
  const s = app.getState();
  s.jobs[0].capacity = 1;
  app.dispatch("recomputeMatch");
  assert.deepEqual(
    s.matchResults.filter((r) => r.jobId).map((r) => r.seniorId),
    ["S-101"],
  );
  app.dispatch("confirmMatchPlan");
  app.dispatch("approveMatch");
  app.dispatch("matchingType:유형2");
  assert.equal(s.matchingFlow.stage, "setup");
  assert.deepEqual(s.matchResults, []);
  app.dispatch("matchingType:유형1");
  assert.equal(s.matchingFlow.stage, "approved");
  assert.equal(s.matchingFlow.planConfirmed, true);
});
test("inquiry memo survives paging and status filters restart at page one", () => {
  const app = setup(),
    s = app.getState();
  s.authSessions.org = { signedIn: true };
  s.inquiries = Array.from({ length: 12 }, (_, i) => ({
    id: "Q-" + i,
    status: "신규",
    company: "기업" + i,
    body: "원문",
    at: "2026-11-28T00:00:00Z",
  }));
  app.show("ORG-09");
  app.dispatch("inquiryPage:2", { "inquiry-note-Q-0": "작성 중 메모" });
  assert.equal(s.drafts["ORG-09"]["inquiry-note-Q-0"], "작성 중 메모");
  assert.equal(s.drafts["ORG-09"]["inquiry-page"], 2);
  assert.match(app.renderToString(), /12건 중 11–12건/);
  app.dispatch("inquiries:전체");
  assert.equal(s.drafts["ORG-09"]["inquiry-page"], 1);
  assert.equal(s.drafts["ORG-09"]["inquiry-note-Q-0"], "작성 중 메모");
  assert.equal(app.profileProgress().total, 32);
});

test("batch exclusions preserve results and candidates across reload, and block approval until recomputed", () => {
  const mem = new Map();
  const storage = {
    getItem: (k) => mem.get(k),
    setItem: (k, v) => mem.set(k, v),
  };
  let app = setup(storage);
  selectFew(app);
  let state = app.getState();
  const original = structuredClone(state.matchResults);
  const candidateCount = state.matchingFlow.candidates.length;
  for (const result of original) {
    app.dispatch(`candidate:${result.seniorId}:${result.jobId}`);
    const resultMessage = app.dispatch("excludeMatch", {
      "match-reason-category": "SCHEDULE",
      "match-reason": "discard this old detail",
    });
    assert.match(resultMessage, /전체 재계산/);
    assert.match(app.renderToString(), /전체 배치안으로/);
    state = app.getState();
    assert.deepEqual(state.matchResults, original);
  }
  assert.equal(state.matchingFlow.exclusions.length, 2);
  assert.ok(state.matchingFlow.exclusions.every((e) => e.reason === ""));
  app = createAgencyWorkspace(null, { storage, path: "/org/matching" });
  state = app.getState();
  app.renderToString();
  assert.equal(state.matchingFlow.candidates.length, candidateCount);
  assert.deepEqual(state.matchResults, original);
  assert.match(app.renderToString(), /재계산 대기 2건/);
  assert.equal(state.matchingFlow.appliedExclusions.length, 0);
  assert.match(app.dispatch("confirmMatchPlan"), /재계산/);
  assert.match(app.dispatch("approveMatch"), /재계산/);
  app.dispatch("recomputeMatch");
  state = app.getState();
  assert.equal(state.matchResults.filter((r) => r.jobId).length, 0);
  const html = app.renderToString();
  assert.match(html, /미배정·제외 현황/);
  assert.equal((html.match(/id="match-exclusions"/g) || []).length, 1);
  assert.doesNotMatch(html, /전체 후보 조합과 미배정 사유|상세 보기 방식/);
  app.dispatch("matchGroup:excluded");
  assert.match(app.renderToString(), /근무 일정/);
  app.dispatch("restoreMatch:0");
  state = app.getState();
  assert.equal(state.matchResults.filter((r) => r.jobId).length, 0);
  assert.equal(state.matchingFlow.exclusionsPending, true);
  app.dispatch("recomputeMatch");
  state = app.getState();
  assert.equal(state.matchResults.filter((r) => r.jobId).length, 1);
});

test("only OTHER requires a detail; all six exclusion reasons use the new codes", () => {
  const app = setup();
  selectFew(app);
  const state = app.getState();
  const result = state.matchResults.find((r) => r.jobId);
  app.dispatch(`candidate:${result.seniorId}:${result.jobId}`);
  assert.doesNotMatch(app.renderToString(), /textarea name="match-reason"/);
  assert.match(
    app.dispatch("excludeMatch", {
      "match-reason-category": "OTHER",
      "match-reason": "   ",
    }),
    /구체적인/,
  );
  assert.equal(state.matchingFlow.exclusions.length, 0);
  for (const category of [
    "WORK_CONTENT",
    "COMMUTE",
    "SCHEDULE",
    "PERFORMANCE",
    "NO_LONGER_WILLING",
    "OTHER",
  ]) {
    app.dispatch("excludeMatch", {
      "match-reason-category": category,
      "match-reason": category === "OTHER" ? "작업 확인 필요" : "old text",
    });
    assert.equal(state.matchingFlow.exclusions[0].category, category);
    assert.equal(
      state.matchingFlow.exclusions[0].reason,
      category === "OTHER" ? "작업 확인 필요" : "",
    );
    app.dispatch("restoreMatch:0");
  }
});

test("exclusion totals count people once and retain reassigned pairs separately", () => {
  const app = setup();
  app.show("ORG-07");
  app.dispatch("clearAllMatchSeniors");
  app.dispatch("clearAllMatchJobs");
  app.dispatch("runMatch", {
    "match-senior-S-101": true,
    "match-job-J-01": true,
    "match-job-J-04": true,
  });
  app.dispatch("optimizeMatch");
  const state = app.getState();
  const first = state.matchResults[0];
  app.dispatch(`candidate:${first.seniorId}:${first.jobId}`);
  app.dispatch("excludeMatch", { "match-reason-category": "WORK_CONTENT" });
  app.show("ORG-07");
  app.dispatch("recomputeMatch");
  const reassigned = state.matchResults[0];
  assert.ok(reassigned.jobId && reassigned.jobId !== first.jobId);
  let html = app.renderToString();
  assert.match(html, /다른 일자리 가배정/);
  assert.doesNotMatch(html, /<h4>제외<\/h4>/);
  app.dispatch(`candidate:${reassigned.seniorId}:${reassigned.jobId}`);
  app.dispatch("excludeMatch", { "match-reason-category": "COMMUTE" });
  app.show("ORG-07");
  app.dispatch("recomputeMatch");
  html = app.renderToString();
  assert.match(html, /제외 조합 2건/);
  assert.match(html, /<h4>제외<\/h4><strong>1<small>명/);
});

test("pending exclusions and restorations have independent snapshots, cancellation and reload", () => {
  const mem = new Map(),
    storage = { getItem: (k) => mem.get(k), setItem: (k, v) => mem.set(k, v) };
  let app = setup(storage);
  selectFew(app);
  const pair = app.getState().matchResults[0];
  app.dispatch(`candidate:${pair.seniorId}:${pair.jobId}`);
  app.dispatch("excludeMatch", { "match-reason-category": "COMMUTE" });
  assert.equal(app.getState().matchingFlow.appliedExclusions.length, 0);
  app.show("ORG-07");
  assert.match(app.renderToString(), /제외 예정/);
  assert.doesNotMatch(app.renderToString(), /제외 조합 1건/);
  app.dispatch(`restoreMatchPair:${pair.seniorId}:${pair.jobId}`);
  assert.equal(app.getState().matchingFlow.exclusionsPending, false);
  app.dispatch(`candidate:${pair.seniorId}:${pair.jobId}`);
  app.dispatch("excludeMatch", { "match-reason-category": "COMMUTE" });
  app.show("ORG-07");
  app.dispatch("recomputeMatch");
  assert.equal(app.getState().matchingFlow.appliedExclusions.length, 1);
  app.dispatch(`restoreMatchPair:${pair.seniorId}:${pair.jobId}`);
  assert.equal(app.getState().matchingFlow.appliedExclusions.length, 1);
  assert.equal(app.getState().matchingFlow.exclusions.length, 0);
  app = createAgencyWorkspace(null, { storage, path: "/org/matching" });
  assert.match(app.renderToString(), /제외 해제 예정/);
  assert.match(app.renderToString(), /제외 조합 1건/);
  app.dispatch(`cancelRestoreMatchPair:${pair.seniorId}:${pair.jobId}`);
  assert.equal(app.getState().matchingFlow.exclusionsPending, false);
  assert.equal(app.getState().matchingFlow.exclusions.length, 1);
});

test("participation withdrawal blocks every job only after calculation and survives reselection", () => {
  const app = setup();
  app.show("ORG-07");
  app.dispatch("clearAllMatchSeniors");
  app.dispatch("clearAllMatchJobs");
  app.dispatch("runMatch", {
    "match-senior-S-101": true,
    "match-senior-S-104": true,
    "match-job-J-01": true,
    "match-job-J-04": true,
  });
  app.dispatch("optimizeMatch");
  const pair = app.getState().matchResults.find((r) => r.seniorId === "S-101");
  app.dispatch(`candidate:${pair.seniorId}:${pair.jobId}`);
  app.dispatch("excludeMatch", {
    "match-reason-category": "NO_LONGER_WILLING",
  });
  assert.equal(
    app.getState().matchResults.find((r) => r.seniorId === "S-101").jobId,
    pair.jobId,
  );
  assert.equal(app.getState().profiles["S-101"].assignmentOutcome, undefined);
  app.show("ORG-07");
  app.dispatch("recomputeMatch");
  let state = app.getState();
  assert.equal(
    state.matchResults.find((r) => r.seniorId === "S-101").jobId,
    null,
  );
  assert.equal(
    state.matchResults.find((r) => r.seniorId === "S-101").reasonCode,
    "NO_LONGER_WILLING",
  );
  assert.match(app.renderToString(), /배치조건 불일치/);
  assert.doesNotMatch(app.renderToString(), /<h4>제외<\/h4>/);
  app.dispatch("confirmMatchPlan");
  app.dispatch("approveMatch");
  const deadline = new Date(Date.now() + 86400000 + 9 * 3600000)
    .toISOString()
    .slice(0, 16);
  app.dispatch("sendMatchOffers", { "match-deadline": deadline });
  assert.equal(
    app.getState().profiles["S-101"].assignmentOutcome.reasonCode,
    "NO_LONGER_WILLING",
  );
  assert.ok(!app.getState().proposals.some((p) => p.seniorId === "S-101"));
});

test("failed recalculation keeps the applied plan and pending edits intact", () => {
  const app = setup();
  selectFew(app);
  const pair = app.getState().matchResults[0],
    original = structuredClone(app.getState().matchResults);
  app.dispatch(`candidate:${pair.seniorId}:${pair.jobId}`);
  app.dispatch("excludeMatch", { "match-reason-category": "COMMUTE" });
  app.getState().profiles["S-104"].agency.selectionScore = "";
  app.show("ORG-07");
  assert.match(app.dispatch("recomputeMatch"), /공식 선발 점수/);
  assert.deepEqual(app.getState().matchResults, original);
  assert.equal(app.getState().matchingFlow.appliedExclusions.length, 0);
  assert.equal(app.getState().matchingFlow.exclusionsPending, true);
});
