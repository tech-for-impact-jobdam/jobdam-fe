import { matchingResponse } from "../features/service-api/matching-response.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import {
  matchingDeadline,
  matchingExclusion,
  matchingPeopleSummary,
  matchingCandidateGroups,
  canReviewMatching,
  matchingRunInput,
} from "../features/service-api/matching-model.ts";
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const catalog = JSON.parse(read("../features/service-api/catalog.json"));
const fixtures = JSON.parse(read("./fixtures/matching.json"));
const compile = (source) =>
  ts.transpileModule(source, {
    fileName: "test.tsx",
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
const validation = {};
vm.runInNewContext(compile(read("../features/service-api/profile-input.ts")), {
  exports: validation,
  require: () => ({}),
});
function harness(payload, status = 200, session = true) {
  const exports = {},
    calls = [];
  vm.runInNewContext(compile(read("../features/service-api/server.ts")), {
    exports,
    Response,
    URLSearchParams,
    TextEncoder,
    process: { env: { BE_BASE_URL: "https://example.test/api" } },
    require(name) {
      if (name === "./matching-response") return { matchingResponse };
      if (name === "server-only") return {};
      if (name === "./profile-input") return validation;
      if (name === "next/headers")
        return {
          cookies: async () => ({
            get: () => (session ? { value: "org-session" } : undefined),
            set() {},
          }),
        };
      if (name === "../../lib/server/be-fetch")
        return {
          BeHttpError: class extends Error {},
          beFetch: async (path, options) => {
            calls.push({ path, options });
            return Response.json(payload, { status });
          },
        };
      if (name === "../auth/senior-service")
        return { SESSION_COOKIE: "__Host-jobdam_session" };
      if (name === "./catalog.json") return catalog;
      throw Error(name);
    },
  });
  return { request: exports.requestService, calls, valid: exports.valid };
}
const runId = fixtures.created.runId,
  candidateId = fixtures.candidate.candidateId;
const params = { runId };
const key = "00000000-0000-4000-8000-000000000024";
const deadline = "2099-12-05T18:00:00+09:00";
const timestamp = "2026-12-02T00:00:00Z";
const result = {
  resultId: "1000012",
  candidateId,
  runId,
  senior: { id: "12", name: "시니어 12" },
  job: { id: "31", title: "복지관 안내" },
  outcome: "ASSIGNED",
  score: 85,
  isReviewed: false,
  detail: {
    reasons: ["공식 참여 자격 충족"],
    unmet: [],
    toCheck: ["mock response"],
  },
  scoreBreakdown: { skill: 73, preference: 90, region: 100 },
  mock: true,
};
const results = {
  items: [result],
  nextCursor: null,
  summary: {
    assigned: 1,
    unassigned: 0,
    jobTotals: [
      {
        jobId: "31",
        title: "복지관 안내",
        assigned: 1,
        capacity: 2,
        remaining: 1,
      },
    ],
  },
};
const samples = {
  matchingTargets: [{}, fixtures.targets],
  createMatchingRun: [
    {
      body: {
        recruitmentId: fixtures.targets.recruitmentId,
        seniorIds: ["12"],
        jobIds: ["31"],
        operation: "CHECK",
        parentRunId: null,
      },
      idempotencyKey: key,
    },
    fixtures.created,
    201,
  ],
  matchingRuns: [{ query: { limit: 100 } }, fixtures.runs],
  matchingRun: [{ params }, fixtures.run],
  matchingCandidates: [
    { params, query: { limit: 100 } },
    fixtures["/candidates"],
  ],
  matchingCandidate: [{ params: { runId, candidateId } }, fixtures.candidate],
  patchMatchingCandidate: [
    {
      params: { runId, candidateId },
      body: {
        isExcluded: true,
        exclusionReason: "OTHER",
        exclusionNote: "근무 일정 확인",
      },
      idempotencyKey: key,
    },
    {
      runId,
      candidateId,
      isExcluded: true,
      exclusionReason: "OTHER",
      exclusionNote: "근무 일정 확인",
      updatedAt: timestamp,
      mock: true,
    },
  ],
  matchingResults: [{ params }, results],
  matchingResult: [{ params: { runId, resultId: result.resultId } }, result],
  confirmMatchingResult: [
    {
      params: { runId, resultId: result.resultId },

      idempotencyKey: key,
    },
    {
      runId,
      resultId: result.resultId,
      isReviewed: true,
      updatedAt: timestamp,
      mock: true,
    },
  ],
  reviewMatchingRun: [
    { params, idempotencyKey: key },
    {
      runId,
      reviewed: true,
      reviewedResultCount: 1,
      reviewedAt: timestamp,
      mock: true,
    },
    201,
  ],
  approveMatchingRun: [
    { params, idempotencyKey: key },
    {
      runId,
      approved: true,
      assignmentCount: 1,
      jobAssignmentStatus: "PENDING_APPROVAL",
      approvedAt: timestamp,
      mock: true,
    },
    201,
  ],
  sendMatchingOffers: [
    {
      params,
      body: { responseDeadline: deadline, proposalNote: null },
      idempotencyKey: key,
    },
    {
      runId,
      offerStatus: "PROPOSED",
      offerCount: 1,
      responseDeadline: deadline,
      mock: true,
    },
    201,
  ],
  matchingOffers: [
    { params },
    {
      items: [
        {
          assignmentId: result.resultId,
          senior: result.senior,
          job: result.job,
          status: "PROPOSED",
          responseDeadline: deadline,
          rejectReason: null,
        },
      ],
      summary: {
        total: 1,
        pendingApproval: 0,
        proposed: 1,
        accepted: 0,
        rejected: 0,
      },
      nextCursor: null,
    },
  ],
};
for (const [operation, [input, payload, status = 200]] of Object.entries(
  samples,
)) {
  test(`${operation} uses the server cookie, validated response and exact matching path`, async () => {
    const { request, calls } = harness(payload, status);
    const answer = await request(operation, input);
    assert.equal(answer.ok, true, JSON.stringify(answer));
    assert.equal(calls.length, 1);
    assert.equal(
      calls[0].options.headers.Cookie,
      "__Host-jobdam_session=org-session",
    );
    assert.equal(calls[0].options.pathBase, "origin");
    assert.equal(calls[0].options.method, catalog[operation].method);
    const expected = catalog[operation].path.replace(
      /\{([^}]+)\}/g,
      (_, k) => input.params[k],
    );
    assert.equal(calls[0].path.split("?")[0], expected);
    if (input.body)
      assert.deepEqual(JSON.parse(calls[0].options.body), input.body);
    assert.equal(calls[0].options.headers["Idempotency-Key"], undefined);
    assert.equal(
      JSON.stringify(answer).includes("never-send-to-browser"),
      false,
    );
  });
}
test("all 14 matching operations require a session; writes require a retry key", async () => {
  for (const [operation, [input, payload, status = 200]] of Object.entries(
    samples,
  )) {
    const noSession = harness(payload, status, false);
    assert.equal((await noSession.request(operation, input)).error.status, 401);
    assert.equal(noSession.calls.length, 0);
    if (catalog[operation].idempotent) {
      const h = harness(payload, status);
      const missing = { ...input };
      delete missing.idempotencyKey;
      assert.equal((await h.request(operation, missing)).error.status, 422);
      assert.equal(h.calls.length, 0);
    }
  }
});
test("bad IDs, duplicate targets, missing exclusion notes, missing parent and expired deadlines never reach BE", async () => {
  const cases = [
    ["matchingRun", { params: { runId: "../other" } }],
    [
      "createMatchingRun",
      {
        ...samples.createMatchingRun[0],
        body: { ...samples.createMatchingRun[0].body, seniorIds: ["12", "12"] },
      },
    ],
    [
      "createMatchingRun",
      {
        ...samples.createMatchingRun[0],
        body: {
          ...samples.createMatchingRun[0].body,
          operation: "RECOMPUTE",
          parentRunId: null,
        },
      },
    ],
    [
      "patchMatchingCandidate",
      {
        ...samples.patchMatchingCandidate[0],
        body: {
          isExcluded: true,
          exclusionReason: "OTHER",
          exclusionNote: " ",
        },
      },
    ],
    [
      "patchMatchingCandidate",
      {
        ...samples.patchMatchingCandidate[0],
        body: {
          isExcluded: false,
          exclusionReason: "COMMUTE",
          exclusionNote: null,
        },
      },
    ],
    [
      "sendMatchingOffers",
      {
        ...samples.sendMatchingOffers[0],
        body: {
          responseDeadline: "2000-01-01T09:00:00+09:00",
          proposalNote: null,
        },
      },
    ],
  ];
  for (const [operation, input] of cases) {
    const h = harness({});
    assert.equal((await h.request(operation, input)).error.status, 422);
    assert.equal(h.calls.length, 0);
  }
});
test("run creation accepts mock 201 and async 202 but malformed results fail closed", async () => {
  for (const status of [200, 201, 202])
    assert.equal(
      (
        await harness(
          {
            ...fixtures.created,
            status: status === 202 ? "RUNNING" : "COMPLETED",
          },
          status,
        ).request("createMatchingRun", samples.createMatchingRun[0])
      ).ok,
      true,
    );
  for (const operation of [
    "matchingCandidates",
    "matchingResults",
    "matchingOffers",
  ])
    assert.equal(
      (
        await harness({ items: [{}], nextCursor: null }).request(operation, {
          params,
        })
      ).ok,
      false,
    );
});
test("candidate counts are unique people, not six combinations", () => {
  const counts = matchingPeopleSummary(fixtures["/candidates"].items);
  assert.equal(counts.feasible, 3);
  assert.equal(counts.review, 0);
  assert.equal(counts.infeasible, 0);
});
test("Korean deadline handles timezone, invalid dates and future only; exclusion restore clears reason", () => {
  assert.equal(
    matchingDeadline("2027-01-02T18:00", Date.parse("2027-01-01T00:00:00Z")),
    "2027-01-02T18:00:00+09:00",
  );
  for (const date of ["2027-02-30T10:00", "2020-01-01T10:00", "bad"])
    assert.throws(() => matchingDeadline(date));
  assert.throws(() => matchingExclusion(true, "OTHER", " "));
  assert.deepEqual(matchingExclusion(false, "COMMUTE", "old"), {
    isExcluded: false,
    exclusionReason: null,
    exclusionNote: null,
  });
});
test("review requires every assigned result and recompute restores exact run selection", () => {
  assert.equal(canReviewMatching(results.items), false);
  assert.equal(canReviewMatching([{ ...result, isReviewed: true }]), true);
  assert.equal(canReviewMatching([]), false);
  assert.throws(() => matchingRunInput(fixtures.run, "RECOMPUTE"));
  const r = { ...fixtures.run, operation: "OPTIMIZE" };
  assert.deepEqual(matchingRunInput(r, "RECOMPUTE"), {
    recruitmentId: r.recruitmentId,
    seniorIds: r.seniorIds,
    jobIds: r.jobIds,
    operation: "RECOMPUTE",
    parentRunId: r.runId,
  });
});

test("matching screen completes selection → check → optimize → confirm → review → approve → offer through its buttons", async () => {
  const exported = {},
    frames = new Map(),
    calls = [],
    targetQueries = [];
  let frame,
    url = new URL("https://example.test/org/matching"),
    nextRun = 2000,
    pendingEffects = [];
  const runs = new Map();
  let rows = [],
    pendingApproval = false,
    offered = false;
  const element = (type, props, key) => ({ type, props: props || {}, key });
  const react = {
    useState(initial) {
      const index = frame.cursor++;
      const owner = frame;
      if (!(index in owner.values))
        owner.values[index] =
          typeof initial === "function" ? initial() : initial;
      return [
        owner.values[index],
        (value) => {
          owner.values[index] =
            typeof value === "function" ? value(owner.values[index]) : value;
        },
      ];
    },
    useEffect(fn, deps) {
      const index = frame.cursor++;
      const owner = frame,
        old = owner.values[index];
      if (!old || deps.some((v, i) => v !== old[i])) {
        owner.values[index] = deps;
        pendingEffects.push(fn);
      }
    },
  };
  function data(operation, input) {
    if (operation === "matchingTargets") {
      const recruitments = [
        {
          id: "103",
          code: "R-03",
          name: "공동체 모집",
          programType: "COMMUNITY",
        },
        {
          id: "101",
          code: "R-01",
          name: "공공서비스 모집",
          programType: "PUBLIC_SERVICE",
        },
        {
          id: "102",
          code: "R-02",
          name: "역량활용 모집",
          programType: "COMPETENCY",
        },
      ];
      const selected = recruitments.find(
        (r) => r.id === input.query?.recruitmentId,
      );
      targetQueries.push(input.query?.recruitmentId || null);
      if (!selected)
        return {
          ...fixtures.targets,
          recruitmentId: null,
          programType: null,
          recruitments,
        };
      return {
        ...fixtures.targets,
        recruitments,
        recruitmentId: selected.id,
        programType: selected.programType,
        ...(selected.id === "101"
          ? {}
          : {
              seniors: [],
              jobs: [],
              selectableSeniorCount: 0,
              selectableJobCapacity: 0,
            }),
      };
    }
    if (operation === "matchingRuns")
      return { items: [...runs.values()], nextCursor: null };
    if (operation === "matchingRun") return runs.get(input.params.runId);
    if (operation === "matchingCandidates")
      return {
        ...fixtures["/candidates"],
        items: fixtures["/candidates"].items.map((row) => ({
          ...row,
          runId: input.params.runId,
        })),
      };
    if (operation === "matchingResults")
      return {
        ...results,
        items: rows,
        summary: { ...results.summary, assigned: rows.length },
      };
    if (operation === "matchingOffers")
      return {
        items:
          pendingApproval || offered
            ? [
                {
                  assignmentId: result.resultId,
                  senior: result.senior,
                  job: result.job,
                  status: offered ? "PROPOSED" : "PENDING_APPROVAL",
                  responseDeadline: offered ? deadline : null,
                  rejectReason: null,
                },
              ]
            : [],
        nextCursor: null,
        summary: {
          total: pendingApproval || offered ? 1 : 0,
          pendingApproval: pendingApproval ? 1 : 0,
          proposed: offered ? 1 : 0,
          accepted: 0,
          rejected: 0,
        },
      };
    throw Error(operation);
  }
  async function request(operation, input) {
    calls.push({ operation, input });
    if (operation === "createMatchingRun") {
      const id = String(nextRun++);
      const r = {
        ...input.body,
        runId: id,
        status: "COMPLETED",
        seniorCount:
          input.body.operation === "CHECK" ? input.body.seniorIds.length : 1,
        jobCount: input.body.jobIds.length,
        mock: true,
      };
      runs.set(id, r);
      rows = input.body.operation === "CHECK" ? [] : [{ ...result, runId: id }];
      return r;
    }
    if (operation === "confirmMatchingResult") {
      rows = rows.map((row) => ({ ...row, isReviewed: true }));
      return { isReviewed: true };
    }
    if (operation === "reviewMatchingRun") return { reviewed: true };
    if (operation === "approveMatchingRun") {
      pendingApproval = true;
      return { approved: true };
    }
    if (operation === "sendMatchingOffers") {
      pendingApproval = false;
      offered = true;
      return { offerCount: 1 };
    }
    return data(operation, input);
  }
  const router = {
    replace(path) {
      const next = new URL(path, url);
      if (url.searchParams.has("runId") && !next.searchParams.has("runId"))
        frames.clear();
      url = next;
    },
  };
  vm.runInNewContext(compile(read("../features/service-api/matching.tsx")), {
    exports: exported,
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval() {},
    window: { confirm: () => true },
    require(name) {
      if (name === "react/jsx-runtime")
        return { jsx: element, jsxs: element, Fragment: "fragment" };
      if (name === "react") return react;
      if (name === "next/link") return { default: "a", __esModule: true };
      if (name === "next/navigation")
        return {
          useRouter: () => router,
          useSearchParams: () => url.searchParams,
        };
      if (name === "./matching-model")
        return {
          matchingDeadline,
          matchingExclusion,
          matchingPeopleSummary,
          matchingCandidateGroups,
          canReviewMatching,
          matchingRunInput,
          matchingReasonLabels: { COMMUTE: "통근" },
        };
      if (name === "./client")
        return {
          label: (value) => value,
          LoadState: () => null,
          useService: (op, input) => ({
            data: data(op, input),
            loading: false,
            error: "",
            refresh() {},
          }),
          service: request,
          useMutation: () => ({
            pending: false,
            message: "",
            setMessage() {},
            run: (fn) => fn(() => key),
          }),
        };
      throw Error(name);
    },
  });
  function expand(node, path = "root") {
    if (node === null || node === undefined || typeof node === "boolean")
      return [];
    if (Array.isArray(node))
      return node.flatMap((n, i) => expand(n, path + "/" + i));
    if (typeof node !== "object") return [node];
    if (typeof node.type === "function") {
      const id = path + ":" + node.type.name + ":" + (node.key || "");
      let owner = frames.get(id);
      if (!owner) {
        owner = { values: [], cursor: 0 };
        frames.set(id, owner);
      }
      owner.cursor = 0;
      const previous = frame;
      frame = owner;
      const result = node.type(node.props);
      frame = previous;
      return expand(result, id);
    }
    return [node, ...expand(node.props.children, path + "/" + node.type)];
  }
  const text = (node) =>
    expand(node.props?.children)
      .filter((v) => typeof v === "string" || typeof v === "number")
      .join("");
  const render = () => expand(element(exported.ApiMatching, {}));
  let tree = render();
  async function settle() {
    for (let i = 0; i < 4; i++) {
      const jobs = pendingEffects;
      pendingEffects = [];
      jobs.forEach((fn) => fn());
      await new Promise(setImmediate);
      tree = render();
    }
  }
  async function click(name, index = 0) {
    const button = tree.filter(
      (node) => node?.type === "button" && text(node) === name,
    )[index];
    assert.ok(button, "button " + name);
    assert.ok(!button.props.disabled, "enabled " + name);
    await button.props.onClick();
    await settle();
  }
  async function selectRecentRun(value) {
    const select = tree.find(
      (node) => node?.type === "select" && text(node).includes("새 대상 선택"),
    );
    assert.ok(select, "recent run selector");
    select.props.onChange({ target: { value } });
    await settle();
  }
  function assertTypeOneSetup() {
    assert.equal(url.searchParams.get("runId"), null);
    assert.ok(
      tree.some(
        (node) =>
          node?.type === "button" &&
          text(node) === "TYPE_1" &&
          node.props["aria-pressed"],
      ),
    );
    assert.equal(targetQueries.at(-1), "101");
  }
  for (const type of ["TYPE_2", "TYPE_3"]) {
    await click(type);
    assert.ok(
      tree.some((node) => node?.type === "h3" && text(node) === "대상 시니어"),
    );
    assert.ok(
      tree.some(
        (node) =>
          node?.type === "h3" && text(node) === "잔여 정원이 있는 일자리",
      ),
    );
    assert.equal(
      tree.filter((node) => node?.type === "strong" && text(node) === "0명")
        .length,
      2,
    );
    assert.equal(
      tree.filter(
        (node) => node?.type === "input" && node.props.type === "checkbox",
      ).length,
      0,
    );
    assert.equal(
      tree.find(
        (node) => node?.type === "button" && text(node) === "필수조건 검사",
      ).props.disabled,
      true,
    );
    assert.equal(
      calls.filter((row) => row.operation === "createMatchingRun").length,
      0,
    );
  }
  assert.ok(targetQueries.includes("102"));
  assert.ok(targetQueries.includes("103"));
  await click("TYPE_1");
  await click("전체선택", 0);
  await click("전체선택", 1);
  await click("필수조건 검사");
  assert.equal(
    calls.find((row) => row.operation === "createMatchingRun").input.body
      .operation,
    "CHECK",
  );
  const checkRun = url.searchParams.get("runId");
  assert.ok(checkRun);
  await selectRecentRun("");
  assertTypeOneSetup();
  await selectRecentRun(checkRun);
  await click("대상 다시 선택");
  assertTypeOneSetup();
  await selectRecentRun(checkRun);
  assert.ok(
    tree.some(
      (node) => node?.type === "h3" && text(node) === "배치 가능 인원 명단",
    ),
  );
  assert.ok(
    tree.some(
      (node) => node?.type === "h3" && text(node) === "배치 불가 인원 명단",
    ),
  );
  assert.equal(
    tree.some(
      (node) => node?.type === "button" && text(node) === "대상 선택으로",
    ),
    false,
  );
  const calculate = tree.find(
    (node) => node?.type === "button" && text(node) === "전체 최적 가배정 계산",
  );
  assert.ok(
    tree.some(
      (node) =>
        node?.props?.className === "actions" &&
        (node.props.children || []).includes?.(calculate) &&
        expand(node).some(
          (child) =>
            child?.type === "button" && text(child) === "대상 다시 선택",
        ),
    ),
  );
  await click("일자리 보기");
  assert.ok(
    tree.some(
      (node) => node?.type === "button" && text(node) === "필수조건 상세",
    ),
  );
  await click("전체 최적 가배정 계산");
  assert.equal(
    calls.filter((row) => row.operation === "createMatchingRun")[1].input.body
      .operation,
    "OPTIMIZE",
  );
  assert.equal(
    tree.find(
      (node) => node?.type === "button" && text(node) === "전체 배치안 승인",
    ).props.disabled,
    true,
  );
  assert.ok(
    tree.some((node) => node?.props?.className === "match-distribution"),
  );
  assert.ok(
    tree.some(
      (node) => node?.type === "h3" && text(node) === "미배정·제외 현황",
    ),
  );
  assert.ok(
    tree.some(
      (node) => node?.type === "h3" && text(node) === "가배정 결과 명단",
    ),
  );
  await click("확인 완료");
  const writes = calls.filter((row) =>
    ["confirmMatchingResult", "reviewMatchingRun"].includes(row.operation),
  );
  assert.deepEqual(
    writes.map((row) => row.operation),
    ["confirmMatchingResult", "reviewMatchingRun"],
  );
  await click("전체 배치안 승인");
  assert.ok(
    tree.some(
      (node) =>
        node?.type === "h3" && text(node) === "배치안 승인 완료 · 일괄 제안",
    ),
  );
  const deadlineInput = tree.find(
    (node) => node?.type === "input" && node.props.type === "datetime-local",
  );
  assert.ok(deadlineInput);
  let pickerOpened = false;
  deadlineInput.props.onClick({
    currentTarget: {
      showPicker() {
        pickerOpened = true;
      },
    },
  });
  assert.equal(pickerOpened, true);
  assert.doesNotThrow(() => deadlineInput.props.onClick({ currentTarget: {} }));
  assert.doesNotThrow(() =>
    deadlineInput.props.onClick({
      currentTarget: {
        showPicker() {
          throw Error("Unsupported picker");
        },
      },
    }),
  );
  assert.equal(
    tree.some(
      (node) =>
        node?.type === "summary" && text(node) === "이전 매칭 실행 확인",
    ),
    false,
  );
  deadlineInput.props.onChange({ target: { value: "2099-12-05T18:00" } });
  await settle();
  await click("1명에게 일괄 제안 보내기");
  assert.equal(
    calls.find((row) => row.operation === "sendMatchingOffers").input.body
      .responseDeadline,
    deadline,
  );
  assert.ok(tree.some((node) => node?.props?.id === "match-responses"));
});

test("feasibility rosters group people once, keep review reasons, and include people without a candidate", () => {
  const sample = fixtures["/candidates"].items[0];
  const groups = matchingCandidateGroups(
    [
      {
        ...sample,
        candidateId: "1",
        seniorId: "10",
        jobId: "20",
        feasibility: "FEASIBLE",
        isExcluded: false,
      },
      {
        ...sample,
        candidateId: "2",
        seniorId: "10",
        jobId: "21",
        feasibility: "INFEASIBLE",
        isExcluded: false,
      },
      {
        ...sample,
        candidateId: "3",
        seniorId: "11",
        jobId: "20",
        feasibility: "REVIEW",
        isExcluded: false,
        detail: { toCheck: ["조건 확인"] },
      },
      {
        ...sample,
        candidateId: "4",
        seniorId: "12",
        jobId: "20",
        feasibility: "FEASIBLE",
        isExcluded: true,
        exclusionReason: "COMMUTE",
      },
    ],
    ["10", "11", "12", "13"],
  );
  assert.deepEqual(
    groups.feasible.map((row) => row.seniorId),
    ["10"],
  );
  assert.equal(groups.feasible[0].candidates.length, 1);
  assert.deepEqual(
    groups.infeasible.map((row) => row.seniorId),
    ["11", "12", "13"],
  );
  assert.ok(groups.infeasible[0].reasons.includes("검토 필요"));
  assert.ok(groups.infeasible[0].reasons.includes("조건 확인"));
  assert.ok(groups.infeasible[1].reasons.includes("통근"));
  assert.equal(groups.infeasible[2].candidates.length, 0);
});

test("DB targets accept the deployed rootless response and retain recruitment/type/capacity data", async () => {
  const payload = {
    recruitments: [
      {
        id: "101",
        code: "R-01",
        name: "공공서비스 모집",
        programType: "PUBLIC_SERVICE",
      },
    ],
    seniors: [
      {
        id: "81",
        name: "예시 시니어",
        employeeNumber: null,
        officialScore: null,
        programType: "PUBLIC_SERVICE",
        applicationStatus: "SELECTED",
        selectable: true,
      },
      {
        id: "82",
        name: "대기 시니어",
        employeeNumber: null,
        officialScore: 0,
        programType: "PUBLIC_SERVICE",
        applicationStatus: "RECEIVED",
        selectable: false,
      },
    ],
    jobs: [
      {
        id: "31",
        title: "도서 정리",
        jobType: "TYPE_1",
        programType: "PUBLIC_SERVICE",
        status: "OPEN",
        capacity: 3,
        occupiedCount: 1,
        remainingCapacity: 1,
        selectable: true,
      },
    ],
  };
  const answer = await harness(payload).request("matchingTargets", {
    query: { recruitmentId: "101" },
  });
  assert.equal(answer.ok, true, JSON.stringify(answer));
  assert.equal(answer.data.recruitmentId, "101");
  assert.equal(answer.data.programType, "PUBLIC_SERVICE");
  assert.equal(answer.data.selectableSeniorCount, 1);
  assert.equal(answer.data.selectableJobCapacity, 1);
  assert.equal(answer.data.jobs[0].jobNumber, null);
  assert.equal(answer.data.jobs[0].capacity, 3);
  const all = await harness({ ...payload, recruitments: [] }).request(
    "matchingTargets",
    {},
  );
  assert.equal(all.ok, true);
  assert.equal(all.data.recruitmentId, null);
});
test("DB candidate nesting and recommendation details normalize without losing names, zero scores or commute", async () => {
  const row = {
    candidateId: "501",
    runId: "15",
    senior: { id: "81", name: "예시 시니어", employeeNumber: "S-81" },
    job: { id: "31", title: "도서 정리" },
    feasibility: "FEASIBLE",
    fitScore: 0,
    isExcluded: false,
    exclusionReason: null,
    exclusionNote: null,
  };
  const list = await harness({ items: [row], nextCursor: null }).request(
    "matchingCandidates",
    { params: { runId: "15" } },
  );
  assert.equal(list.ok, true, JSON.stringify(list));
  assert.equal(list.data.items[0].seniorId, "81");
  assert.equal(list.data.items[0].senior.name, "예시 시니어");
  assert.equal(list.data.summary.feasibleSeniorCount, 1);
  const detail = {
    reasons: ["COMMUTE_OK"],
    unmet: [],
    toCheck: [],
    commute: { result: "FEASIBLE", durationMinutes: 0 },
    score: {
      breakdown: { skill: 0, preference: 70, commute: 90, environment: 50 },
    },
  };
  const answer = await harness({
    ...row,
    conditions: detail,
    scoreBreakdown: detail,
  }).request("matchingCandidate", {
    params: { runId: "15", candidateId: "501" },
  });
  assert.equal(answer.ok, true, JSON.stringify(answer));
  assert.equal(answer.data.commute.durationMinutes, 0);
  assert.deepEqual(Array.from(answer.data.detail.reasons), ["COMMUTE_OK"]);
  const resultPayload = {
    resultId: "701",
    candidateId: "501",
    runId: "15",
    senior: row.senior,
    job: row.job,
    outcome: "ASSIGNED",
    score: 0,
    isReviewed: false,
    scoreBreakdown: detail,
    detail: { reasons: [], unmet: [], toCheck: [] },
  };
  const read = await harness(resultPayload).request("matchingResult", {
    params: { runId: "15", resultId: "701" },
  });
  assert.equal(read.ok, true, JSON.stringify(read));
  assert.equal(read.data.scoreBreakdown.skill, 0);
  assert.equal(read.data.scoreBreakdown.commute, 90);
});
test("DB result and offer summaries derive from retrieved rows; a full limit never masquerades as a complete list", async () => {
  const raw = {
    items: [
      {
        resultId: "701",
        senior: { id: "81", name: "예시 시니어" },
        job: { id: "31", title: "도서 정리" },
        outcome: "ASSIGNED",
        score: 85.2,
        isReviewed: false,
        detail: {},
      },
    ],
    nextCursor: null,
  };
  const answer = await harness(raw).request("matchingResults", {
    params: { runId: "15" },
  });
  assert.equal(answer.ok, true, JSON.stringify(answer));
  assert.equal(answer.data.summary.assigned, 1);
  assert.equal(answer.data.summaryDerived, true);
  assert.deepEqual(Array.from(answer.data.summary.jobTotals), []);
  const limited = await harness(raw).request("matchingResults", {
    params: { runId: "15" },
    query: { limit: 1 },
  });
  assert.equal(limited.data.possiblyTruncated, true);
  const offers = await harness({
    items: [
      {
        assignmentId: "901",
        senior: raw.items[0].senior,
        job: raw.items[0].job,
        status: "REJECTED",
        responseDeadline: null,
        rejectReason: "OTHER",
        rejectReasonNote: "일정 변경",
      },
    ],
    nextCursor: null,
  }).request("matchingOffers", { params: { runId: "15" } });
  assert.equal(offers.ok, true, JSON.stringify(offers));
  assert.equal(offers.data.summary.rejected, 1);
  assert.equal(offers.data.items[0].rejectReasonNote, "일정 변경");
});
test("DB numeric response IDs normalize and confirmation/review/approval send no body or idempotency requirement", async () => {
  const run = await harness({
    items: [
      {
        id: "16",
        organizationId: 2,
        orgStaffId: 3,
        recruitmentId: "101",
        operation: "OPTIMIZE",
        parentRunId: "15",
        status: "COMPLETED",
        seniorCount: 1,
        jobCount: 1,
      },
    ],
    nextCursor: null,
  }).request("matchingRuns", {});
  assert.equal(run.ok, true, JSON.stringify(run));
  assert.equal(run.data.items[0].runId, "16");
  assert.equal(run.data.items[0].organizationId, undefined);
  for (const operation of [
    "confirmMatchingResult",
    "reviewMatchingRun",
    "approveMatchingRun",
  ]) {
    const [, original] = samples[operation];
    const payload = { ...original, runId: 16 };
    if (operation === "confirmMatchingResult") payload.resultId = 701;
    const h = harness(payload),
      answer = await h.request(operation, {
        params:
          operation === "confirmMatchingResult"
            ? { runId: "16", resultId: "701" }
            : { runId: "16" },
      });
    assert.equal(answer.ok, true, operation + JSON.stringify(answer));
    assert.equal(answer.data.runId, "16");
    assert.equal(h.calls[0].options.body, undefined);
    assert.equal(h.calls[0].options.headers["Idempotency-Key"], undefined);
  }
  assert.equal(
    matchingRunInput(fixtures.run, "OPTIMIZE").parentRunId,
    fixtures.run.runId,
  );
});

test("DB create response retains protected targets and normalizes engine numeric ID arrays", async () => {
  const payload = {
    runId: "15",
    parentRunId: null,
    recruitmentId: "101",
    operation: "CHECK",
    status: "COMPLETED",
    seniorCount: 2,
    jobCount: 1,
    protectedSeniorCount: 1,
    protectedSeniorIds: [20],
    eligibleSeniorIds: [12, 15],
    availableJobIds: [31],
    candidateCount: 2,
    resultCount: 0,
  };
  const answer = await harness(payload, 201).request(
    "createMatchingRun",
    samples.createMatchingRun[0],
  );
  assert.equal(answer.ok, true, JSON.stringify(answer));
  assert.deepEqual(Array.from(answer.data.protectedSeniorIds), ["20"]);
  assert.deepEqual(Array.from(answer.data.eligibleSeniorIds), ["12", "15"]);
  assert.deepEqual(Array.from(answer.data.availableJobIds), ["31"]);
  assert.equal(answer.data.seniorCount, 2);
});
