import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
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
      env: { SENIOR_AUTH_MODE: "api", BE_BASE_URL: "https://example.test/api" },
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
