import { matchingResponse } from "../features/service-api/matching-response.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { collectCursorPages } from "../features/service-api/cursor-pages.ts";
import {
  seniorPoolCounts,
  jobPoolCounts,
} from "../features/service-api/pool-counts.ts";
import { schedule } from "../features/service-api/job-format.ts";
import { toggleOption } from "../features/senior/questions.ts";
const metadata = JSON.parse(
  readFileSync(
    new URL("../features/service-api/profile-metadata.json", import.meta.url),
  ),
);
function load(path) {
  const exports = {};
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  vm.runInNewContext(code, {
    exports,
    require: (name) => {
      assert.equal(name, "./profile-metadata.json");
      return metadata;
    },
  });
  return exports;
}
const model = load("../features/service-api/profile-model.ts"),
  { validProfileInput } = load("../features/service-api/profile-input.ts");
const q = {
  questionCode: "WORK_SLOT",
  responseType: "MULTI_CHOICE",
  items: [
    { code: "MORNING", label: "오전", options: [], hasText: false },
    { code: "AFTERNOON", label: "오후", options: [], hasText: false },
  ],
};
const plain = (value) => JSON.parse(JSON.stringify(value));
test("multi-choice sends deselected options as zero and never grants AI provenance", () => {
  const rows = plain(
    model.questionPayload(q, { MORNING: 1, AFTERNOON: 0 }, {}, []),
  );
  assert.deepEqual(rows, [
    { itemCode: "MORNING", level: 1, textValue: null, source: "SELF" },
    { itemCode: "AFTERNOON", level: 0, textValue: null, source: "SELF" },
  ]);
  assert.throws(() => model.questionPayload(q, { MORNING: 1 }, {}, []));
});
test("zero is a saved answer, but a missing parent cannot complete a dependent question", () => {
  const child = {
    questionCode: "POSTURE_STANDING_DURATION",
    responseType: "SINGLE_CHOICE",
    items: [
      {
        code: "POSTURE_STANDING_DURATION",
        options: [{ level: 1, label: "짧게" }],
        hasText: false,
        label: "서 있는 시간",
      },
    ],
  };
  assert.equal(model.questionDone(child, []), false);
  assert.equal(
    model.questionDone(child, [{ itemCode: "POSTURE_STANDING", level: 0 }]),
    true,
  );
  assert.equal(
    model.questionDone(child, [{ itemCode: "POSTURE_STANDING", level: 1 }]),
    false,
  );
  assert.equal(
    model.questionDone(q, [
      { itemCode: "MORNING", level: 0 },
      { itemCode: "AFTERNOON", level: 0 },
    ]),
    true,
  );
});
test("changing a parent to no removes the old hidden answer from the working form", () => {
  const previous = { POSTURE_STANDING: 1, POSTURE_STANDING_DURATION: 2 };
  assert.deepEqual(
    plain(model.changeAnswerLevel("POSTURE_STANDING", 0, previous)),
    { POSTURE_STANDING: 0 },
  );
  assert.equal(previous.POSTURE_STANDING_DURATION, 2);
});
test("changing an answer to zero clears its old text and unknown levels are rejected", () => {
  const question = {
    questionCode: "TOOLS",
    responseType: "YES_NO",
    items: [{ code: "TOOL_OTHER", options: [], hasText: true, label: "기타" }],
  };
  const rows = model.questionPayload(
    question,
    { TOOL_OTHER: 0 },
    { TOOL_OTHER: "old" },
    [{ itemCode: "TOOL_OTHER", level: 1, textValue: "stored" }],
  );
  assert.equal(rows[0].textValue, null);
  assert.throws(() =>
    model.questionPayload(question, { TOOL_OTHER: 2 }, {}, []),
  );
});
test("experience PATCH sends changed fields only, preserves category, and excludes immutable fields", () => {
  assert.deepEqual(
    plain(
      model.experiencePatch(
        {
          title: "수정",
          description: null,
          experienceType: "LIFE",
          source: "OCR",
          interviewId: "9",
        },
        {
          title: "이전",
          description: "내용",
          categoryItemCode: "PREF_TASK_CARE",
        },
      ),
    ),
    { title: "수정", description: null },
  );
});
test("calendar dates and acquired years use Korean date boundaries", () => {
  const now = new Date("2026-11-28T16:00:00Z");
  assert.equal(
    validProfileInput("saveBasicInfo", { birthDate: "2026-11-29" }, now),
    false,
  );
  assert.equal(
    validProfileInput("saveBasicInfo", { birthDate: "2026-02-30" }, now),
    false,
  );
  assert.equal(
    validProfileInput(
      "saveBasicInfo",
      { birthDate: "1950-02-28", availableFrom: "2026-12-01" },
      now,
    ),
    true,
  );
  assert.equal(
    validProfileInput(
      "createExperiences",
      {
        experiences: [
          { experienceType: "LICENSE", title: "자격", acquiredYear: 2027 },
        ],
      },
      now,
    ),
    false,
  );
});
test("region exclusivity, duplicate answers and typed experience fields are validated", () => {
  assert.equal(
    validProfileInput("saveProfileRegions", {
      regionAny: true,
      regionIds: ["1"],
    }),
    false,
  );
  assert.equal(
    validProfileInput("saveProfileAnswers", {
      answers: [{ itemCode: "A" }, { itemCode: "A" }],
    }),
    false,
  );
  assert.equal(
    validProfileInput("createExperiences", {
      experiences: [
        { experienceType: "CAREER", title: "일", acquiredYear: 2020 },
      ],
    }),
    false,
  );
  assert.equal(
    validProfileInput("createExperiences", {
      experiences: [{ experienceType: "CAREER", title: "일", source: "SELF" }],
    }),
    true,
  );
});
test("13 catalog additions preserve description fields, 201 creation, 200 deletion and authenticated access", () => {
  const catalog = JSON.parse(
    readFileSync(
      new URL("../features/service-api/catalog.json", import.meta.url),
    ),
  );
  const keys = [
    "profileQuestions",
    "profileRegions",
    "seniorProfile",
    "saveBasicInfo",
    "saveProfileConsents",
    "saveProfileRegions",
    "saveProfileAnswers",
    "interviewState",
    "createInterview",
    "experiences",
    "createExperiences",
    "saveExperience",
    "deleteExperience",
  ];
  for (const key of keys) {
    assert.equal(catalog[key].role, "senior");
    assert.equal(catalog[key].public, false);
  }
  assert.ok(
    catalog.createExperiences.body.properties.experiences.items.properties
      .description,
  );
  assert.ok(
    catalog.experiences.response.properties.experiences.items.properties
      .description,
  );
  assert.equal(catalog.createInterview.status, 201);
  assert.equal(catalog.createExperiences.status, 201);
  assert.equal(catalog.deleteExperience.status, 200);
  assert.deepEqual(catalog.saveExperience.body.required, undefined);
  assert.equal(catalog.saveExperience.body.minProperties, 1);
});

function serviceHarness(payload, status = 200) {
  const exports = {};
  const catalog = JSON.parse(
    readFileSync(
      new URL("../features/service-api/catalog.json", import.meta.url),
    ),
  );
  const code = ts.transpileModule(
    readFileSync(
      new URL("../features/service-api/server.ts", import.meta.url),
      "utf8",
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        esModuleInterop: true,
      },
    },
  ).outputText;
  vm.runInNewContext(code, {
    exports,
    Response,
    URLSearchParams,
    TextEncoder,
    process: {
      env: {
        BE_BASE_URL: "https://example.test/api",
      },
    },
    require(name) {
      if (name === "./matching-response") return { matchingResponse };
      if (name === "server-only") return {};
      if (name === "./profile-input") return { validProfileInput };
      if (name === "next/headers")
        return {
          cookies: async () => ({ get: () => ({ value: "test-session" }) }),
        };
      if (name === "../../lib/server/be-fetch")
        return {
          beFetch: async () => Response.json(payload, { status }),
          BeHttpError: class extends Error {},
        };
      if (name === "../auth/senior-service")
        return { SESSION_COOKIE: "test-session" };
      if (name === "./catalog.json") return catalog;
      throw Error("Unexpected test import: " + name);
    },
  });
  return {
    request: exports.requestService,
    catalog,
    valid: exports.valid,
    project: exports.project,
  };
}
function responseFixture(schema) {
  if (schema.oneOf) return responseFixture(schema.oneOf[0]);
  if (schema.nullable) return null;
  if (schema.pattern === "^[1-9][0-9]*$") return "123";
  if (schema.enum) return schema.enum[0];
  if (schema.type === "object")
    return Object.fromEntries(
      (schema.required || []).map((key) => [
        key,
        responseFixture(schema.properties[key]),
      ]),
    );
  if (schema.type === "array")
    return Array.from({ length: schema.minItems || 0 }, () =>
      responseFixture(schema.items),
    );
  if (schema.type === "boolean") return false;
  if (schema.type === "number" || schema.type === "integer")
    return schema.minimum || 0;
  return "fixture";
}
test("new completion values survive the server response filter for every profile read/save response", async () => {
  const { catalog } = serviceHarness({});
  const cases = {
    seniorProfile: {},
    saveBasicInfo: { body: { name: "테스트" } },
    saveProfileRegions: { body: { regionAny: true, regionIds: [] } },
    saveProfileAnswers: {
      body: { answers: [{ itemCode: "POSTURE_STANDING", level: 0 }] },
    },
    interviewState: {},
    createExperiences: {
      body: {
        experiences: [
          { experienceType: "CAREER", title: "테스트 경력", source: "SELF" },
        ],
      },
    },
    saveExperience: { params: { id: "123" }, body: { title: "수정 경력" } },
    deleteExperience: { params: { id: "123" } },
  };
  for (const [operation, input] of Object.entries(cases)) {
    const payload = responseFixture(catalog[operation].response);
    payload.completeness = {
      isComplete: false,
      percent: 73,
      requiredCount: 19,
      completedCount: 14,
      missingBasicInfo: [],
      missingFields: ["WORK_REGION"],
    };
    const harness = serviceHarness(payload, catalog[operation].status);
    const result = await harness.request(operation, input);
    assert.equal(result.ok, true, operation + ": " + JSON.stringify(result));
    assert.deepEqual(
      plain(result.data.completeness),
      payload.completeness,
      operation,
    );
  }
});
test("deployed legacy completion stays usable without inventing a percentage; malformed new rates are rejected", async () => {
  const { catalog } = serviceHarness({});
  const payload = responseFixture(catalog.seniorProfile.response);
  payload.completeness = {
    isComplete: false,
    missingBasicInfo: ["birthDate"],
    missingFields: ["WORK_REGION"],
  };
  const old = await serviceHarness(payload).request("seniorProfile", {});
  assert.equal(old.ok, true);
  assert.equal(Object.hasOwn(old.data.completeness, "percent"), false);
  for (const percent of [-1, 101, 73.5]) {
    const result = await serviceHarness({
      ...payload,
      completeness: { ...payload.completeness, percent },
    }).request("seniorProfile", {});
    assert.equal(result.ok, false);
  }
});

test("documented fields named title and description survive all request and response schemas", () => {
  const { catalog } = serviceHarness({});
  function check(schema, path) {
    if (!schema) return;
    for (const key of schema.required || [])
      assert.ok(
        schema.properties?.[key],
        path + "." + key + " must have a declared schema",
      );
    for (const [key, child] of Object.entries(schema.properties || {}))
      check(child, path + "." + key);
    if (schema.items) check(schema.items, path + "[]");
  }
  for (const [name, entry] of Object.entries(catalog))
    for (const part of ["body", "query", "params", "response"])
      check(entry[part], name + "." + part);
  assert.ok(catalog.saveJob.body.properties.title);
  assert.ok(catalog.saveJob.body.properties.description);
});
test("a senior home with an existing offer accepts the documented title and description", async () => {
  const { catalog } = serviceHarness({}),
    schema = catalog.seniorSummary.response;
  const payload = responseFixture(schema);
  payload.offer = responseFixture({
    ...schema.properties.offer,
    nullable: false,
  });
  payload.offer.jobSnapshot = responseFixture({
    ...schema.properties.offer.properties.jobSnapshot,
    nullable: false,
  });
  const result = await serviceHarness(payload).request("seniorSummary", {});
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(result.data.offer.title, payload.offer.title);
  assert.equal(
    Object.hasOwn(result.data.offer.jobSnapshot, "description"),
    true,
  );
});
test("agency job create/update and senior detail retain title/description fields", async () => {
  const { catalog } = serviceHarness({});
  for (const operation of ["createJob", "saveJob", "orgSenior"]) {
    const entry = catalog[operation],
      payload = responseFixture(entry.response),
      input = {};
    if (Object.keys(entry.params.properties).length)
      input.params = responseFixture(entry.params);
    if (entry.query.required?.length)
      input.query = responseFixture(entry.query);
    if (entry.body) {
      input.body = responseFixture(entry.body);
      input.body.title = "테스트 일자리";
      input.body.description = "테스트 설명";
    }
    if (entry.idempotent)
      input.idempotencyKey = "00000000-0000-4000-8000-000000000000";
    if (operation === "orgSenior") {
      payload.experiences = [
        responseFixture(entry.response.oneOf[0].properties.experiences.items),
      ];
    }
    const result = await serviceHarness(payload, entry.status).request(
      operation,
      input,
    );
    assert.equal(result.ok, true, operation + ": " + JSON.stringify(result));
  }
});
test("shared query hook never exposes its internal React key to any role screen", () => {
  const exports = {};
  const code = ts.transpileModule(
    readFileSync(
      new URL("../features/service-api/client.tsx", import.meta.url),
      "utf8",
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  vm.runInNewContext(code, {
    exports,
    require(name) {
      if (name === "react/jsx-runtime") return {};
      if (name === "react")
        return {
          useState: (initial) => [initial, () => {}],
          useCallback: (fn) => fn,
          useEffect: () => {},
        };
      if (name === "next/navigation") return { useRouter: () => ({}) };
      if (name === "./actions") return {};
      if (name === "./job-format") return { schedule };
      throw Error("Unexpected import " + name);
    },
  });
  for (const operation of ["seniorSummary", "dashboard", "businessMe"]) {
    const result = exports.useService(operation, {});
    assert.equal(Object.hasOwn(result, "key"), false);
    assert.equal(result.loading, true);
    assert.equal(typeof result.refresh, "function");
  }
});

test("multi-choice questions show one required legend, named options and preserve full 0/1 answer submission", () => {
  const exports = {};
  const element = (type, props, key) => ({ type, props, key });
  const code = ts.transpileModule(
    readFileSync(
      new URL(
        "../features/service-api/profile-question-fields.tsx",
        import.meta.url,
      ),
      "utf8",
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    },
  ).outputText;
  const fieldExports = {};
  const fieldCode = ts.transpileModule(
    readFileSync(
      new URL("../features/senior/field.tsx", import.meta.url),
      "utf8",
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  vm.runInNewContext(fieldCode, {
    exports: fieldExports,
    require(name) {
      if (name === "react/jsx-runtime") return { jsx: element, jsxs: element };
      if (name === "./questions") return { toggleOption };
      if (name === "./answer-detail") return { AnswerDetail: () => null };
      if (name === "./senior.module.css") return { default: {} };
      throw Error("Unexpected Field import " + name);
    },
  });
  vm.runInNewContext(code, {
    exports,
    require(name) {
      if (name === "react/jsx-runtime") return { jsx: element, jsxs: element };
      if (name === "./profile-model") return model;
      if (name === "../senior/field") return fieldExports;
      if (name === "../senior/senior.module.css") return {};
      throw Error("Unexpected import " + name);
    },
  });
  function nodes(root) {
    return !root
      ? []
      : Array.isArray(root)
        ? root.flatMap(nodes)
        : typeof root === "object"
          ? [
              root,
              ...nodes(
                typeof root.type === "function"
                  ? root.type(root.props)
                  : root.props?.children,
              ),
            ]
          : [root];
  }
  for (const [questionCode, title] of [
    ["WORK_SLOTS", "가능한 시간대"],
    ["WORK_DAYS", "가능한 요일"],
    ["COMMUTE_MODES", "출퇴근 수단"],
    ["DIGITAL_TOOLS", "사용할 수 있는 기기·도구"],
    ["PREFERRED_TASKS", "선호하는 작업"],
    ["AVOIDED_TASKS", "피하고 싶은 작업"],
  ]) {
    const question = {
      questionCode,
      responseType: "MULTI_CHOICE",
      items: ["오전", "오후", "저녁"].map((label, index) => ({
        code: "CHOICE_" + index,
        label,
        hasText: false,
        options: [],
      })),
    };
    let values = { CHOICE_0: 1 };
    const tree = exports.ProfileQuestionFields({
      question,
      title: "분류명",
      required: true,
      levels: values,
      notes: {},
      setLevels: (update) => {
        values = update(values);
      },
      setNotes: () => {},
    });
    const all = nodes(tree),
      legends = all.filter((n) => n.type === "legend"),
      inputs = all.filter((n) => n.type === "input");
    assert.equal(legends.length, 1);
    assert.equal(
      nodes(legends[0])
        .filter((n) => typeof n === "string")
        .join(""),
      title + " 필수",
    );
    assert.equal(inputs.length, 3);
    assert.equal(
      all.filter((n) => typeof n === "string" && n.includes("필수")).length,
      1,
    );
    assert.equal(all.includes("선택"), false);
    inputs[1].props.onChange({ target: { checked: true } });
    const rows = plain(model.questionPayload(question, values, {}, []));
    assert.deepEqual(
      rows.map((row) => row.level),
      [1, 1, 0],
    );
  }
});

test("saved required answers lead to experience only when competency is the sole missing field", () => {
  const { needsExperienceOnly } = load(
    "../features/service-api/profile-completion.ts",
  );
  const value = {
    isComplete: false,
    percent: 94,
    missingBasicInfo: [],
    missingFields: ["COMPETENCY"],
  };
  assert.equal(needsExperienceOnly(value), true);
  assert.equal(needsExperienceOnly({ ...value, percent: 90 }), true);
  assert.equal(
    needsExperienceOnly({ ...value, missingBasicInfo: ["programType"] }),
    true,
  );
  assert.equal(
    needsExperienceOnly({
      ...value,
      missingBasicInfo: ["programType"],
      missingFields: [],
    }),
    true,
  );
  assert.equal(
    needsExperienceOnly({ ...value, missingBasicInfo: ["address"] }),
    false,
  );
  assert.equal(
    needsExperienceOnly({
      ...value,
      missingFields: ["COMPETENCY", "WORK_REGION"],
    }),
    false,
  );
  assert.equal(
    needsExperienceOnly({ ...value, missingFields: ["WORK_REGION"] }),
    false,
  );
  assert.equal(
    needsExperienceOnly({ ...value, isComplete: true, missingFields: [] }),
    false,
  );
});

test("completion fallback matches BE counting rules and prefers the server percentage", () => {
  const { completionPercent } = load(
    "../features/service-api/profile-completion.ts",
  );
  const fields = Array.from({ length: 16 }, (_, index) => ({
    code:
      index === 0
        ? "WORK_REGION"
        : index === 1
          ? "COMPETENCY"
          : "FIELD_" + index,
    name: "문항",
    category: "분류",
    isRequired: true,
    questions:
      index < 2
        ? []
        : [
            {
              questionCode: "Q_" + index,
              responseType: "YES_NO",
              items: [
                {
                  code: "ITEM_" + index,
                  label: "질문",
                  hasText: false,
                  options: [],
                },
              ],
            },
          ],
  }));
  fields.push({
    code: "NOT_INPUTTABLE",
    name: "자동 정보",
    category: "분류",
    isRequired: true,
    questions: [],
  });
  const value = {
    isComplete: false,
    missingBasicInfo: [],
    missingFields: fields.slice(0, 11).map((field) => field.code),
  };
  assert.equal(completionPercent(value, fields), 42); // 8/19, rounded down
  assert.equal(completionPercent({ ...value, percent: 73 }, fields), 73);
  assert.equal(
    completionPercent({ ...value, isComplete: true, missingFields: [] }, []),
    100,
  );
  assert.equal(completionPercent(value, []), undefined);
  assert.equal(
    completionPercent({ ...value, missingFields: ["UNKNOWN_FIELD"] }, fields),
    undefined,
  );
});

test("API completion card shows FE fallback progress without the temporary missing-field list", () => {
  const exports = {},
    element = (type, props, key) => ({ type, props, key });
  const source =
    readFileSync(
      new URL("../features/service-api/profile.tsx", import.meta.url),
      "utf8",
    ) + "\nexport { ProfileContent };";
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  const { completionPercent } = load(
    "../features/service-api/profile-completion.ts",
  );
  function SummaryMarker() {}
  vm.runInNewContext(code, {
    exports,
    require(name) {
      if (name === "react/jsx-runtime") return { jsx: element, jsxs: element };
      if (name === "react")
        return { useState: (initial) => [initial, () => {}] };
      if (name === "next/navigation") return { useRouter: () => ({}) };
      if (name === "./client")
        return { useMutation: () => ({}), label: (value) => value };
      if (name === "./profile-model") return model;
      if (name === "./profile-completion") return { completionPercent };
      if (name === "./profile-summary")
        return { ProfileSummary: SummaryMarker };
      if (name === "./profile-metadata.json") return metadata;
      return {};
    },
  });
  function nodes(root) {
    return !root
      ? []
      : Array.isArray(root)
        ? root.flatMap(nodes)
        : typeof root === "object"
          ? [root, ...nodes(root.props?.children)]
          : [root];
  }
  const fields = [
    { code: "WORK_REGION", name: "근무지역", isRequired: true, questions: [] },
  ];
  const completion = {
    isComplete: false,
    missingBasicInfo: [],
    missingFields: ["WORK_REGION"],
  };
  const card = nodes(
    exports.CompletionStatus({ value: completion, fields, home: true }),
  );
  assert.equal(card.find((node) => node.type === "progress").props.value, 75);
  assert.ok(card.includes("프로필 작성 중"));
  assert.equal(
    card.some((node) => node.type === "ul"),
    false,
  );
  const { catalog } = serviceHarness({}),
    profile = responseFixture(catalog.seniorProfile.response);
  profile.profileId = "123";
  profile.completeness = completion;
  const incomplete = nodes(
    exports.ProfileContent({ profile, fields, regions: [], refresh: () => {} }),
  );
  assert.equal(
    incomplete.some((node) => node.type === SummaryMarker),
    false,
  );
  assert.equal(incomplete.includes("기본정보"), false);
  assert.equal(incomplete.includes("내가 알려드린 정보"), false);
});

test("job schedule omits absent time slots without placeholder hyphens", () => {
  assert.equal(
    schedule({
      workDays: ["MON", "WED"],
      timeSlot: null,
      workStartTime: "09:00:00",
      workEndTime: "12:00:00",
    }),
    "월·수 09:00~12:00",
  );
  assert.equal(
    schedule({
      workDays: ["FRI"],
      timeSlot: "AFTERNOON",
      workStartTime: "13:00:00",
      workEndTime: "16:00:00",
    }),
    "금 오후 13:00~16:00",
  );
  assert.equal(schedule({ workDays: [], timeSlot: null }), "");
});

test("exit save retains prior answers without validating an unfinished current question", () => {
  assert.equal(model.canSaveOnExit("story", "", false), false);
  assert.equal(model.canSaveOnExit("story", "입력 중", false), false);
  assert.equal(model.canSaveOnExit("story", "답변 완료", true), true);
  assert.equal(model.canSaveOnExit("basic", null), false);
  assert.equal(model.canSaveOnExit("region", []), false);
  assert.equal(model.canSaveOnExit("region", true), true);
  assert.equal(model.canSaveOnExit("question", [undefined]), false);
  assert.equal(model.canSaveOnExit("question", [1, undefined]), false);
  assert.equal(model.canSaveOnExit("question", [0, 0]), true);
});

for (const audience of ["org", "business"]) {
  test(`${audience} login ignores leftover signup proof and submits LOGIN OTP`, async () => {
    const exports = {},
      calls = [];
    const element = (type, props) => ({ type, props });
    const draft = {
      company: "테스트 기관",
      contact: "테스트 담당자",
      email: "",
      phone: audience === "org" ? "00000002002" : "00000003002",
      verified: true,
    };
    let stateIndex = 0,
      pending;
    const code = ts.transpileModule(
      readFileSync(
        new URL("../features/service-api/desktop-auth.tsx", import.meta.url),
        "utf8",
      ),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      },
    ).outputText;
    vm.runInNewContext(code, {
      exports,
      require(name) {
        if (name === "react/jsx-runtime")
          return { jsx: element, jsxs: element };
        if (name === "react")
          return {
            useState: (initial) => [
              stateIndex++ === 0 ? draft.phone : initial,
              () => {},
            ],
            useRef: (value) => ({ current: value }),
            useEffect: () => {},
          };
        if (name === "next/navigation")
          return {
            usePathname: () => `/${audience}/login`,
            useSearchParams: () => new URLSearchParams(),
            useRouter: () => ({
              push: () => {
                throw Error("Login must not navigate to signup terms");
              },
            }),
          };
        if (name === "./desktop-context")
          return {
            useDesktopApi: () => ({ audience, registrationPending: true }),
            useDesktopSignupDraft: () => ({ draft, setDraft: () => {} }),
          };
        if (name === "./return-path")
          return { safeReturnPath: () => `/${audience}` };
        if (name === "./client")
          return {
            useMutation: () => ({
              pending: false,
              run: (work) => {
                pending = work();
              },
              setMessage: () => {},
            }),
          };
        if (name === "../auth/desktop-actions")
          return {
            sendDesktopOtp: async (role, input) => {
              calls.push({ role, input });
              return {
                ok: true,
                data: {
                  phoneVerificationId: "test",
                  expiresAt: "2030-01-01T00:03:00Z",
                  resendAvailableAt: "2030-01-01T00:01:00Z",
                },
              };
            },
          };
        return {};
      },
    });
    function nodes(root) {
      return !root
        ? []
        : Array.isArray(root)
          ? root.flatMap(nodes)
          : typeof root === "object"
            ? [root, ...nodes(root.props?.children)]
            : [root];
    }
    const view = nodes(exports.DesktopAuth());
    const text = view.filter((value) => typeof value === "string").join(" ");
    assert.ok(text.includes("인증번호 받기"));
    assert.ok(!text.includes("다음 · 약관 확인"));
    assert.ok(!text.includes("본인 인증 완료"));
    view
      .find((node) => node?.type === "form")
      .props.onSubmit({
        preventDefault() {},
        currentTarget: { checkValidity: () => true },
      });
    await pending;
    assert.equal(calls.length, 1);
    assert.deepEqual(plain(calls[0]), {
      role: audience,
      input: { phone: draft.phone, authType: "LOGIN" },
    });
  });
}

test("AI requests validate turn counts and unique interview IDs before reaching BE", async () => {
  const h = serviceHarness({ followUpQuestion: null });
  for (const turns of [
    [],
    Array.from({ length: 3 }, () => ({ question: "질문", answer: "답변" })),
  ]) {
    assert.equal(
      (
        await h.request("interviewFollowUp", {
          body: { questionCode: "ROLE", turns },
        })
      ).error.status,
      422,
    );
  }
  assert.equal(
    (
      await h.request("extractInterviews", {
        body: { interviewIds: ["31", "31"] },
      })
    ).error.status,
    422,
  );
  assert.equal(
    (
      await h.request("interviewFollowUp", {
        body: {
          questionCode: "ROLE",
          turns: [{ question: "이전 일", answer: "조리 보조" }],
        },
      })
    ).ok,
    true,
  );
  assert.equal(
    (await h.request("retryEvidenceOcr", { params: { fileKey: "../other" } }))
      .error.status,
    422,
  );
});
test("AI candidate responses are projected without accidental upstream secrets", async () => {
  const payload = {
    interviews: [{ id: "31", extractStatus: "DONE" }],
    candidates: {
      experiences: [
        {
          experienceType: "CAREER",
          title: "조리 보조",
          organizationName: null,
          periodRange: null,
          description: null,
          skills: null,
          categoryItemCode: null,
          interviewId: "31",
        },
      ],
      answers: [
        {
          itemCode: "PREF_TASK_MEAL",
          level: 1,
          textValue: null,
          interviewId: "31",
        },
      ],
    },
  };
  const result = await serviceHarness(payload).request("extractInterviews", {
    body: { interviewIds: ["31"] },
  });
  assert.equal(result.ok, true);
  assert.equal(result.data.candidates.experiences[0].interviewId, "31");
  assert.equal(JSON.stringify(result).includes("private"), false);
  payload.secret = "private";
  assert.equal(
    (await serviceHarness(payload).request("extractInterviews", { body: {} }))
      .ok,
    false,
  );
  delete payload.secret;
  payload.candidates.answers[0].level = 3;
  assert.equal(
    (await serviceHarness(payload).request("extractInterviews", { body: {} }))
      .ok,
    false,
  );
});
test("evidence attachment accepts issued keys and explicit removal, rejects paths", async () => {
  const h = serviceHarness({});
  assert.equal(
    h.valid({ fileKey: "ev_" + "a".repeat(32) }, h.catalog.saveExperience.body),
    true,
  );
  assert.equal(h.valid({ fileKey: null }, h.catalog.saveExperience.body), true);
  assert.equal(
    h.valid({ fileKey: "/some/file" }, h.catalog.saveExperience.body),
    false,
  );
  assert.equal(h.catalog.retryEvidenceOcr.body, null);
});
test("evidence upload validates size, format and type before sending photos", () => {
  const { evidenceError } = load("../features/service-api/evidence-policy.ts");
  assert.equal(
    evidenceError({ name: "photo.jpg", size: 10 * 1024 * 1024 }, "LICENSE"),
    "",
  );
  for (const [file, type] of [
    [{ name: "photo.jpg", size: 0 }, "LICENSE"],
    [{ name: "photo.jpg", size: 10 * 1024 * 1024 + 1 }, "LICENSE"],
    [{ name: "document.pdf", size: 100 }, "LICENSE"],
    [{ name: "photo.png", size: 100 }, "OTHER"],
  ])
    assert.notEqual(evidenceError(file, type), "");
});
function uploadHarness({ session = "session", payload, status = 201 } = {}) {
  const exports = {},
    calls = [];
  const h = serviceHarness({});
  vm.runInNewContext(
    ts.transpileModule(
      readFileSync(
        new URL("../features/service-api/evidence-actions.ts", import.meta.url),
        "utf8",
      ),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          esModuleInterop: true,
        },
      },
    ).outputText,
    {
      exports,
      File,
      FormData,
      process: { env: {} },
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
            beFetch: async (path, options) => {
              calls.push({ path, options });
              return Response.json(payload, { status });
            },
            BeHttpError: class extends Error {},
          };
        if (name === "./server") return { valid: h.valid, project: h.project };
        if (name === "./evidence-schema.json")
          return JSON.parse(
            readFileSync(
              new URL(
                "../features/service-api/evidence-schema.json",
                import.meta.url,
              ),
            ),
          );
        if (name === "./evidence-policy")
          return load("../features/service-api/evidence-policy.ts");
        throw Error(name);
      },
    },
  );
  return { upload: exports.uploadEvidence, calls };
}
test("photo upload is authenticated multipart, strips unknown fields and keeps the key server side", async () => {
  const data = {
    fileKey: "ev_" + "a".repeat(32),
    expiresAt: "2026-12-02T00:00:00Z",
    ocr: {
      status: "FAILED",
      candidate: null,
      lowConfidenceFields: [],
      rawText: null,
    },
  };
  const h = uploadHarness({ payload: data });
  const form = new FormData();
  form.set("file", new File(["photo"], "photo.png", { type: "image/png" }));
  form.set("docType", "LICENSE");
  form.set("ocr", "true");
  form.set("Cookie", "attacker");
  const result = await h.upload(form);
  assert.equal(result.ok, true);
  assert.equal(h.calls[0].path, "/v1/seniors/me/evidence-files");
  assert.equal(h.calls[0].options.headers.Cookie, "session=session");
  assert.equal(h.calls[0].options.headers["Content-Type"], undefined);
  assert.equal(h.calls[0].options.body.get("Cookie"), null);
  assert.equal(JSON.stringify(result).includes("secret"), false);
  const unauth = uploadHarness({ session: null });
  assert.equal((await unauth.upload(form)).error.status, 401);
  assert.equal(unauth.calls.length, 0);
  const noMode = uploadHarness({ payload: data });
  assert.equal((await noMode.upload(form)).ok, true);
});

test("evidence photo route authenticates requests and never exposes BE location", async () => {
  function routeHarness({ session = "session", type = "image/png" } = {}) {
    const exports = {},
      calls = [];
    vm.runInNewContext(
      ts.transpileModule(
        readFileSync(
          new URL(
            "../app/senior/experience/evidence/[id]/route.ts",
            import.meta.url,
          ),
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
        Response,
        process: { env: {} },
        require(name) {
          if (name === "next/headers")
            return {
              cookies: async () => ({
                get: () => (session ? { value: session } : undefined),
              }),
            };
          if (name.endsWith("senior-service"))
            return { SESSION_COOKIE: "session" };
          if (name.endsWith("be-fetch"))
            return {
              BeHttpError: class extends Error {},
              beFetch: async (path, options) => {
                calls.push({ path, options });
                return new Response("photo", {
                  headers: { "Content-Type": type },
                });
              },
            };
          throw Error(name);
        },
      },
    );
    return {
      get: (id) => exports.GET(null, { params: Promise.resolve({ id }) }),
      calls,
    };
  }
  const h = routeHarness(),
    response = await h.get("31");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(h.calls[0].options.headers.Cookie, "session=session");
  assert.equal(await response.text(), "photo");
  const unauth = routeHarness({ session: null });
  assert.equal((await unauth.get("31")).status, 401);
  assert.equal(unauth.calls.length, 0);
  const invalid = routeHarness();
  assert.equal((await invalid.get("../other")).status, 404);
  assert.equal(invalid.calls.length, 0);
  assert.equal(
    (await routeHarness({ type: "text/html" }).get("31")).status,
    503,
  );
});

test("AI review never saves extracted suggestions until the user selects and confirms", async () => {
  const exports = {},
    states = [],
    calls = [];
  let cursor = 0;
  const element = (type, props) => ({ type, props });
  vm.runInNewContext(
    ts.transpileModule(
      readFileSync(
        new URL("../features/service-api/profile-ai.tsx", import.meta.url),
        "utf8",
      ),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      },
    ).outputText,
    {
      exports,
      require(name) {
        if (name === "react/jsx-runtime")
          return { jsx: element, jsxs: element };
        if (name === "react")
          return {
            useState(initial) {
              const index = cursor++;
              if (!(index in states)) states[index] = initial;
              return [
                states[index],
                (value) => {
                  states[index] =
                    typeof value === "function" ? value(states[index]) : value;
                },
              ];
            },
          };
        if (name === "next/navigation")
          return { useRouter: () => ({ refresh() {} }) };
        if (name === "./profile-fields") return { ContractInput: () => null };
        if (name === "./profile-metadata.json") return metadata;
        if (name === "../senior/senior.module.css") return {};
        if (name === "./client")
          return {
            ServiceError: class extends Error {},
            useMutation: () => ({
              pending: false,
              message: "",
              setMessage() {},
              run: (fn) => fn(),
            }),
            service: async (operation, input) => {
              calls.push({ operation, input });
              if (operation === "interviewState")
                return {
                  aiConsent: true,
                  speakingQuestions: [{ interviewId: "31" }],
                };
              if (operation === "profileQuestions")
                return {
                  fields: [
                    {
                      questions: [
                        {
                          items: [
                            { code: "TASK", label: "할 수 있는 일" },
                            { code: "OLD", label: "기존 답변" },
                          ],
                        },
                      ],
                    },
                  ],
                };
              if (operation === "seniorProfile")
                return { answers: [{ itemCode: "OLD", level: 0 }] };
              if (operation === "extractInterviews")
                return {
                  interviews: [{ id: "31", extractStatus: "DONE" }],
                  candidates: {
                    experiences: [
                      {
                        experienceType: "CAREER",
                        title: "조리 보조",
                        organizationName: null,
                        periodRange: null,
                        description: null,
                        skills: null,
                        categoryItemCode: null,
                        interviewId: "31",
                      },
                    ],
                    answers: [
                      {
                        itemCode: "OLD",
                        level: 1,
                        textValue: null,
                        interviewId: "31",
                      },
                      {
                        itemCode: "TASK",
                        level: 1,
                        textValue: null,
                        interviewId: "31",
                      },
                    ],
                  },
                };
              return {};
            },
          };
        throw Error(name);
      },
    },
  );
  function nodes(root) {
    if (!root) return [];
    if (Array.isArray(root)) return root.flatMap(nodes);
    if (typeof root !== "object") return [root];
    return [root, ...nodes(root.props?.children)];
  }
  function render() {
    cursor = 0;
    return nodes(exports.InterviewCandidates({}));
  }
  const text = (node) =>
    nodes(node)
      .filter((n) => typeof n === "string")
      .join("");
  await render()
    .find((n) => n.type === "button" && text(n) === "이야기에서 찾아보기")
    .props.onClick();
  let tree = render();
  assert.equal(
    calls.some(
      (c) => c.operation.startsWith("create") || c.operation.startsWith("save"),
    ),
    false,
  );
  assert.equal(
    tree.filter((n) => n.type === "input" && n.props.type === "checkbox")
      .length,
    2,
  ); // Existing answer is excluded.
  tree
    .find((n) => n.type === "input" && n.props.type === "checkbox")
    .props.onChange();
  tree = render();
  await tree
    .find((n) => n.type === "button" && text(n) === "선택한 내용 저장")
    .props.onClick();
  const writes = calls.filter(
    (c) => c.operation.startsWith("create") || c.operation.startsWith("save"),
  );
  assert.equal(writes.length, 1);
  assert.equal(writes[0].operation, "createExperiences");
  assert.equal(writes[0].input.body.experiences[0].source, "INTERVIEW");
  assert.equal(writes[0].input.body.experiences[0].interviewId, "31");
  assert.equal(
    exports.storyText("첫 답변", "추가 질문", "둘째 답변"),
    "첫 답변\n\n추가 질문\n둘째 답변",
  );
});

for (const completed of [false, true])
  for (const exitChoice of completed
    ? ["아니오", "저장", "공개 동의", "비공개 저장"]
    : ["아니오", "저장"])
    test(`interview navigation stays local and exit ${exitChoice} controls persistence (completed=${completed})`, async () => {
      const exports = {},
        states = [],
        calls = [];
      let cursor = 0,
        scrollTop = 0;
      const effects = [],
        focused = [];
      const viewport = {
        scrollTo({ top }) {
          scrollTop = top;
        },
      };
      const heading = {
        closest(selector) {
          assert.equal(selector, "main");
          return viewport;
        },
        focus(options) {
          focused.push(options);
        },
      };
      const profile = {
        basicInfo: { name: "테스트" },
        answers: [],
        workRegion: { regionAny: true, regionIds: [] },
        completeness: {
          isComplete: false,
          missingBasicInfo: [],
          missingFields: [],
        },
        consents: { aiProcessing: { agreed: true } },
      };
      const data = {
        seniorProfile: profile,
        profileQuestions: { fields: [] },
        profileRegions: { regions: [] },
        interviewState: {
          aiConsent: true,
          speakingQuestions: [
            { questionCode: "ROLE", answered: false },
            { questionCode: "STORY", answered: false },
          ],
        },
      };
      const element = (type, props) => ({ type, props });
      vm.runInNewContext(
        ts.transpileModule(
          readFileSync(
            new URL(
              "../features/service-api/profile-interview.tsx",
              import.meta.url,
            ),
            "utf8",
          ),
          {
            compilerOptions: {
              module: ts.ModuleKind.CommonJS,
              target: ts.ScriptTarget.ES2020,
              jsx: ts.JsxEmit.ReactJSX,
              esModuleInterop: true,
            },
          },
        ).outputText,
        {
          exports,
          require(name) {
            if (name === "react/jsx-runtime")
              return { jsx: element, jsxs: element };
            if (name === "react")
              return {
                useEffect() {
                  cursor++;
                },
                useLayoutEffect(callback, deps) {
                  const index = cursor++;
                  const before = states[index];
                  if (!before || deps.some((value, n) => value !== before[n]))
                    effects.push(callback);
                  states[index] = deps;
                },
                useRef(initial) {
                  const index = cursor++;
                  if (!(index in states)) states[index] = { current: initial };
                  return states[index];
                },
                useState(initial) {
                  const index = cursor++;
                  if (!(index in states))
                    states[index] =
                      typeof initial === "function" ? initial() : initial;
                  return [
                    states[index],
                    (v) => {
                      states[index] =
                        typeof v === "function" ? v(states[index]) : v;
                    },
                  ];
                },
              };
            if (name === "next/navigation")
              return {
                useRouter: () => ({ push() {}, refresh() {} }),
                useSearchParams: () => ({ get: () => null }),
              };
            if (name === "./client")
              return {
                ServiceError: class extends Error {},
                LoadState: () => null,
                useService: (operation) => ({
                  data: data[operation],
                  error: "",
                  loading: false,
                  refresh() {},
                }),
                useMutation: () => ({
                  pending: false,
                  message: "",
                  setMessage() {},
                  run: (fn) => fn(),
                }),
                service: async (operation, input) => {
                  calls.push({ operation, input });
                  return operation === "interviewFollowUp"
                    ? { followUpQuestion: "어떤 일을 하셨나요?" }
                    : {};
                },
              };
            if (name === "./profile-completion")
              return load("../features/service-api/profile-completion.ts");
            if (name === "./profile-model") return model;
            if (name === "./profile-metadata.json") return metadata;
            if (name === "./voice-recorder")
              return { VoiceRecorder: () => null };
            if (name === "./profile-ai")
              return {
                InterviewCandidates: () =>
                  element("section", { children: "이야기에서 찾은 경력·경험" }),
                storyText: (t, q, a) => (q && a ? t + "\n" + q + "\n" + a : t),
              };
            if (name === "./profile-question-fields") return {};
            if (name === "./profile-fields") return {};
            if (name === "../senior/public-consent-dialog") return {};
            if (name === "next/link") return {};
            if (name === "../senior/senior.module.css") return {};
            throw Error(name);
          },
        },
      );
      function nodes(root) {
        if (!root) return [];
        if (Array.isArray(root)) return root.flatMap(nodes);
        if (typeof root !== "object") return [root];
        if (typeof root.type === "function")
          return nodes(root.type(root.props));
        return [root, ...nodes(root.props?.children)];
      }
      const text = (node) =>
        nodes(node)
          .filter((n) => typeof n === "string")
          .join("");
      const render = () => {
        cursor = 0;
        const tree = nodes(exports.ApiInterview());
        tree.find((node) => node.type === "h1").props.ref.current = heading;
        effects.splice(0).forEach((effect) => effect());
        return tree;
      };
      let tree = render();
      scrollTop = 500;
      tree
        .find((n) => n.type === "textarea")
        .props.onChange({ target: { value: "조리 보조로 일했어요" } });
      tree = render();
      assert.equal(
        scrollTop,
        500,
        "editing the same question keeps its scroll",
      );
      await tree
        .find((n) => n.type === "button" && text(n) === "추가 질문 받기")
        .props.onClick();
      tree = render();
      assert.equal(
        tree.some((n) => n.type === "button" && text(n) === "추가 질문 받기"),
        false,
      );
      assert.equal(tree.filter((n) => n.type === "textarea").length, 2);
      tree
        .find((n) => n.type === "textarea")
        .props.onChange({ target: { value: "학교 조리 보조로 일했어요" } });
      tree = render();
      assert.equal(
        tree.some((n) => n.type === "button" && text(n) === "추가 질문 받기"),
        false,
      );
      assert.equal(tree.filter((n) => n.type === "textarea").length, 2);
      await tree
        .find((n) => n.type === "button" && text(n) === "다음")
        .props.onClick();
      await new Promise(setImmediate);
      tree = render();
      assert.equal(
        tree.some((n) => n.type === "button" && text(n) === "추가 질문 받기"),
        true,
      );
      assert.equal(scrollTop, 0, "the next question starts at the top");
      assert.equal(focused.at(-1).preventScroll, true);
      assert.equal(
        calls.filter((c) => c.operation === "interviewFollowUp").length,
        1,
      );
      assert.equal(
        calls.filter((c) => c.operation === "createInterview").length,
        0,
      );
      scrollTop = 500;
      tree
        .find((n) => n.type === "button" && text(n) === "이전")
        .props.onClick();
      tree = render();
      assert.equal(scrollTop, 0, "the previous question starts at the top");
      assert.equal(
        tree.find((n) => n.type === "textarea").props.value,
        "학교 조리 보조로 일했어요",
      );
      await tree
        .find((n) => n.type === "button" && text(n) === "다음")
        .props.onClick();
      await new Promise(setImmediate);
      tree = render();
      if (completed) {
        tree
          .find((n) => n.type === "textarea")
          .props.onChange({ target: { value: "동네 청소를 했어요" } });
        tree = render();
        await tree
          .find((n) => n.type === "button" && text(n) === "다음")
          .props.onClick();
        await new Promise(setImmediate);
        tree = render();
        assert.equal(
          calls.filter((c) => c.operation === "createInterview").length,
          0,
          "finishing the last question must not save",
        );
        assert.match(text(tree.find((n) => n.type === "h1")), /저장해 주세요/);
        tree
          .find(
            (n) =>
              n.type === "button" && text(n).trim() === "경력·경험 입력하기",
          )
          .props.onClick();
        tree = render();
      }
      if (["공개 동의", "비공개 저장"].includes(exitChoice)) {
        assert.equal(text(tree).includes("이야기에서 찾은 경력·경험"), false);
        tree
          .find((n) => typeof n.props?.onDecision === "function")
          .props.onDecision(exitChoice === "공개 동의");
        await new Promise(setImmediate);
        tree = render();
        assert.match(
          text(tree.find((n) => n.type === "h1")),
          /모두 저장했어요/,
        );
        assert.equal(text(tree).includes("이야기에서 찾은 경력·경험"), false);
        assert.equal(
          calls.filter((c) => c.operation === "createInterview").length,
          2,
        );
        assert.equal(
          calls.find((c) => c.operation === "saveProfileConsents").input.body
            .publicProfile,
          exitChoice === "공개 동의",
        );
        return;
      }
      const dialog = tree.find((n) => n.type === "dialog");
      await nodes(dialog)
        .find((n) => n.type === "button" && text(n) === exitChoice)
        .props.onClick();
      await new Promise(setImmediate);
      const writes = calls.filter((c) => c.operation === "createInterview");
      assert.equal(
        writes.length,
        exitChoice === "저장" ? (completed ? 2 : 1) : 0,
      );
      if (writes.length)
        assert.equal(writes[0].input.body.rawText, "학교 조리 보조로 일했어요");
    });

test("SCALE_3 without server option rows renders all three choices and submits the selected numeric level", () => {
  const exports = {},
    element = (type, props) => ({ type, props });
  vm.runInNewContext(
    ts.transpileModule(
      readFileSync(
        new URL(
          "../features/service-api/profile-question-fields.tsx",
          import.meta.url,
        ),
        "utf8",
      ),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      },
    ).outputText,
    {
      exports,
      require(name) {
        if (name === "react/jsx-runtime")
          return { jsx: element, jsxs: element };
        if (name === "./profile-model") return model;
        if (name === "../senior/field") return { Field: () => null };
        throw Error(name);
      },
    },
  );
  for (const code of [
    "HAND_GENERAL",
    "HAND_FINE",
    "HAND_REPEAT",
    "VISION_CHECK",
    "OFFICE_SKILL_LEVEL",
  ]) {
    const question = {
      questionCode: code,
      responseType: "SCALE_3",
      items: [{ code, label: "작업 가능 여부", hasText: false, options: [] }],
    };
    let levels = {};
    const render = () =>
      exports.ProfileQuestionFields({
        question,
        title: "작업",
        required: true,
        levels,
        notes: {},
        setLevels: (update) => {
          levels = update(levels);
        },
        setNotes() {},
      })[0];
    assert.deepEqual(plain(render().props.question.options), [
      "아니다",
      "보통이다",
      "그렇다",
    ]);
    for (const [level, label] of [
      [0, "아니다"],
      [1, "보통이다"],
      [2, "그렇다"],
    ]) {
      render().props.onChange(code, label);
      assert.equal(levels[code], level);
      assert.equal(render().props.answers[code], label);
      assert.equal(
        model.questionPayload(question, levels, {}, [])[0].level,
        level,
      );
    }
    const provided = {
      ...question,
      items: [
        {
          ...question.items[0],
          options: [
            { level: 0, label: "서버 보기0" },
            { level: 1, label: "서버 보기1" },
            { level: 2, label: "서버 보기2" },
          ],
        },
      ],
    };
    const field = exports.ProfileQuestionFields({
      question: provided,
      title: "작업",
      required: true,
      levels,
      notes: {},
      setLevels() {},
      setNotes() {},
    })[0];
    assert.deepEqual(plain(field.props.question.options), [
      "서버 보기0",
      "서버 보기1",
      "서버 보기2",
    ]);
  }
});

test("cursor pages count 1001 real rows across server pages without inventing totals", async () => {
  const calls = [];
  const result = await collectCursorPages(async (cursor) => {
    const start = cursor ? Number(cursor) : 0;
    calls.push(cursor);
    const end = Math.min(1001, start + 100);
    return {
      items: Array.from({ length: end - start }, (_, i) => start + i + 1),
      nextCursor: end < 1001 ? String(end) : null,
    };
  });
  assert.equal(result.length, 1001);
  assert.equal(calls.length, 11);
  assert.deepEqual(
    result.slice(20, 30),
    [21, 22, 23, 24, 25, 26, 27, 28, 29, 30],
  );
  assert.equal(Math.ceil(result.length / 10), 101);
});

test("cursor page counting rejects repeated cursors and stops after cancellation", async () => {
  await assert.rejects(
    () => collectCursorPages(async () => ({ items: [1], nextCursor: "same" })),
    /목록을 끝까지/,
  );
  let active = true,
    reads = 0;
  const result = await collectCursorPages(
    async () => {
      reads++;
      active = false;
      return { items: [1], nextCursor: "next" };
    },
    () => active,
  );
  assert.equal(result, null);
  assert.equal(reads, 1);
});

test("institution connection handles empty cohorts and ADMIN score supports older deployments", async () => {
  const payload = {
    connected: true,
    updatedCount: 0,
    participationTypeCounts: { TYPE_1: 0, TYPE_2: 0, TYPE_3: 0 },
    programTypeCounts: { PUBLIC_SERVICE: 0, COMPETENCY: 0, COMMUNITY: 0 },
    scoreSummary: null,
  };
  const h = serviceHarness(payload);
  assert.equal(h.catalog.connectOrgSeniors.path, "/v1/org/seniors/connect");
  assert.equal(h.catalog.connectOrgSeniors.method, "POST");
  assert.equal(h.catalog.connectOrgSeniors.public, false);
  assert.equal(h.catalog.connectOrgSeniors.body, null);
  const result = await h.request("connectOrgSeniors", {});
  assert.equal(result.ok, true);
  assert.deepEqual(plain(result.data), payload);
  const schema = h.catalog.orgSenior.response.oneOf.find(
    (v) => v.properties?.section?.enum?.[0] === "ADMIN",
  );
  const admin = responseFixture(schema);
  for (const score of [undefined, null, 0, 100]) {
    if (score === undefined) delete admin.seniorSelection;
    else admin.seniorSelection = score;
    const read = await serviceHarness(admin).request("orgSenior", {
      params: { seniorId: "123" },
      query: { section: "ADMIN" },
    });
    assert.equal(read.ok, true);
    assert.equal(read.data.seniorSelection, score);
  }
});

test("pool totals count all rows and keep profile/type buckets disjoint", () => {
  const rows = Array.from({ length: 1001 }, (_, index) => ({
    profileState: index === 0 ? "INCOMPLETE" : "COMPLETE",
    participationType: index < 13 ? null : "TYPE_1",
  }));
  rows[0].participationType = "TYPE_2";
  assert.deepEqual(seniorPoolCounts(rows), [
    ["전체", 1001],
    ["작성 중", 1],
    ["미지정", 12],
    ["지정 완료", 988],
  ]);
  assert.deepEqual(
    jobPoolCounts([
      { jobType: "TYPE_1", capacity: 750 },
      { jobType: "TYPE_3", status: "CLOSED" },
      { jobType: null },
    ]),
    [
      ["전체 일자리", 3],
      ["1유형", 1],
      ["2유형", 0],
      ["3유형", 1],
    ],
  );
  assert.equal(
    seniorPoolCounts([]).every(([, n]) => n === 0),
    true,
  );
});

test("institution connection requires confirmation, refreshes only on success and reports the actual count", async () => {
  const exports = {},
    states = [],
    refs = [];
  let cursor = 0,
    refCursor = 0,
    calls = 0,
    refreshed = 0,
    opened = false,
    focused = false;
  let response = { connected: true, updatedCount: 0 };
  const mutation = {
    pending: false,
    message: "",
    setMessage(value) {
      this.message = value;
    },
    async run(work) {
      try {
        await work();
      } catch (error) {
        this.message = error.message;
      }
    },
  };
  const element = (type, props) => ({ type, props });
  vm.runInNewContext(
    ts.transpileModule(
      readFileSync(
        new URL(
          "../features/service-api/institution-connection.tsx",
          import.meta.url,
        ),
        "utf8",
      ),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      },
    ).outputText,
    {
      exports,
      require(name) {
        if (name === "react/jsx-runtime")
          return { jsx: element, jsxs: element };
        if (name === "react")
          return {
            useRef() {
              const n = refCursor++;
              return (refs[n] ||= { current: null });
            },
            useState(value) {
              const n = cursor++;
              if (!(n in states)) states[n] = value;
              return [
                states[n],
                (next) => {
                  states[n] = next;
                },
              ];
            },
          };
        if (name === "./client")
          return {
            useMutation: () => mutation,
            service: async (operation, input) => {
              calls++;
              assert.equal(operation, "connectOrgSeniors");
              assert.deepEqual(plain(input), {});
              if (response instanceof Error) throw response;
              return response;
            },
          };
        throw Error(name);
      },
    },
  );
  function render() {
    cursor = 0;
    refCursor = 0;
    const tree = exports.InstitutionConnection({ onSaved: () => refreshed++ });
    const nodes = [];
    function visit(node) {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) return node.forEach(visit);
      nodes.push(node);
      visit(node.props?.children);
    }
    visit(tree);
    const dialog = nodes.find((n) => n.type === "dialog");
    dialog.props.ref.current = {
      showModal() {
        opened = true;
      },
      close() {
        opened = false;
        dialog.props.onClose();
      },
    };
    const trigger = nodes.find((n) => n.type === "button");
    trigger.props.ref.current = {
      focus() {
        focused = true;
      },
    };
    return { nodes, dialog, trigger };
  }
  let ui = render();
  ui.trigger.props.onClick();
  assert.equal(opened, true);
  assert.equal(calls, 0);
  ui.nodes
    .find((n) => n.type === "button" && n.props.children === "취소")
    .props.onClick();
  assert.equal(opened, false);
  assert.equal(calls, 0);
  assert.equal(focused, true);
  ui = render();
  ui.trigger.props.onClick();
  await ui.nodes
    .find((n) => n.type === "button" && n.props.children === "전체 정보 연결")
    .props.onClick();
  ui = render();
  assert.equal(refreshed, 1);
  assert.equal(calls, 1);
  assert.equal(
    ui.nodes.some(
      (n) =>
        n.type === "p" &&
        n.props.children === "0명의 시니어 정보를 갱신했습니다.",
    ),
    true,
  );
  ui.nodes
    .find((n) => n.type === "button" && n.props.children === "확인")
    .props.onClick();
  response = new Error("서버 오류");
  ui = render();
  ui.trigger.props.onClick();
  await ui.nodes
    .find((n) => n.type === "button" && n.props.children === "전체 정보 연결")
    .props.onClick();
  ui = render();
  assert.equal(refreshed, 1);
  assert.equal(
    ui.nodes.some(
      (n) => n.props?.role === "alert" && n.props.children === "서버 오류",
    ),
    true,
  );
  assert.equal(
    ui.nodes.some(
      (n) => n.type === "h3" && n.props.children === "기관 정보 연결 완료",
    ),
    false,
  );
});
