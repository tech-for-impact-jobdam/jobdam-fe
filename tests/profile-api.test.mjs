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
