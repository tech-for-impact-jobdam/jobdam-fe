import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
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
        SENIOR_AUTH_MODE: "api",
        ORG_AUTH_MODE: "api",
        BUSINESS_AUTH_MODE: "api",
        BE_BASE_URL: "https://example.test/api",
      },
    },
    require(name) {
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
  return { request: exports.requestService, catalog };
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
