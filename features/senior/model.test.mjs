import test from "node:test";
import assert from "node:assert/strict";
import { toggleOption, answered } from "./questions.ts";
import { completion, canAccept } from "./completion.ts";
import { educationEntries, educationFormValues } from "./education.ts";

test("교육과 자격을 함께 입력하면 각각의 기관과 내용으로 저장한다", () => {
  const entries = educationEntries({
    title: "돌봄 교육",
    period_note: "40시간",
    organization_name: "교육 기관",
    license_title: "조리 자격",
    license_issuer: "자격 기관",
    acquired_year: "2020",
  });
  assert.equal(entries.length, 2);
  assert.equal(entries[0].experience_type, "EDUCATION");
  assert.equal(entries[0].organization_name, "교육 기관");
  assert.equal(entries[0].period_note, "40시간");
  assert.equal(entries[1].experience_type, "LICENSE");
  assert.equal(entries[1].title, "조리 자격");
  assert.equal(entries[1].organization_name, "자격 기관");
  assert.deepEqual(educationEntries({ acquired_year: "2020" }), []);
});

test("기존 자격·초안은 자격 입력칸에 복원하고 교육으로 중복 저장하지 않는다", () => {
  for (const metadata of [
    { experience_type: "LICENSE" },
    { experience_kind: "자격·면허" },
  ]) {
    const restored = educationFormValues({
      ...metadata,
      title: "기존 자격",
      organization_name: "발급 기관",
      acquired_year: "2015",
      source: "OCR",
    });
    const entries = educationEntries(restored);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].experience_type, "LICENSE");
    assert.equal(entries[0].title, "기존 자격");
    assert.equal(entries[0].organization_name, "발급 기관");
    assert.equal(entries[0].source, "OCR");
  }
});
test("상관없음·없음은 구체 항목과 동시에 선택하지 않는다", () => {
  assert.deepEqual(toggleOption(["월"], "상관없음"), ["상관없음"]);
  assert.deepEqual(toggleOption(["상관없음"], "수"), ["수"]);
  assert.deepEqual(toggleOption(["요리"], "없음"), ["없음"]);
  assert.deepEqual(toggleOption(["없음"], "돌봄"), ["돌봄"]);
  assert.deepEqual(toggleOption(["월"], "월"), []);
});
test("아니오와 없음은 미응답과 구분한다", () => {
  assert.equal(answered("아니오"), true);
  assert.equal(answered(["없음"]), true);
  assert.equal(answered("  "), false);
  assert.equal(answered([]), false);
});
test("필수 질문만 답하면 서류·행정정보와 선택 응답 없이도 100%다", async () => {
  const { profileQuestions } = await import("./questions.ts");
  const answers = Object.fromEntries(
    profileQuestions
      .filter((q) => q.required)
      .map((q) => [
        q.code,
        q.type === "multi"
          ? [q.options?.[0] || "없음"]
          : q.options?.[0] || "확인",
      ]),
  );
  const data = { answers, draft: null };
  assert.equal(completion(data).percent, 100);
  assert.equal(completion(data, {}).complete, true);
  const missing = { ...answers };
  delete missing.name;
  assert.ok(completion({ answers: missing, draft: null }).percent < 100);
  assert.equal(
    completion({ answers: missing, draft: { name: "확인" } }).percent,
    100,
  );
  assert.equal(
    completion({ answers: missing, draft: { education_level: "고졸" } })
      .percent,
    completion({ answers: missing, draft: null }).percent,
  );
});
test("대기 중 제안은 근무조건 확인 후에만 수락할 수 있다", () => {
  assert.equal(canAccept("PENDING", false), false);
  assert.equal(canAccept("PENDING", true), true);
  assert.equal(canAccept("ACCEPTED", true), false);
  assert.equal(canAccept("REJECTED", true), false);
});

test("인증 만료와 재발송 경계는 실제 경과 시간을 따른다", async () => {
  const { otpRemaining, formatOtpTime } = await import("./otp.ts");
  const issued = 1000000;
  assert.deepEqual(otpRemaining(issued, issued), { valid: 180, resend: 60 });
  assert.deepEqual(otpRemaining(issued, issued + 59999), {
    valid: 121,
    resend: 1,
  });
  assert.deepEqual(otpRemaining(issued, issued + 60000), {
    valid: 120,
    resend: 0,
  });
  assert.deepEqual(otpRemaining(issued, issued + 180000), {
    valid: 0,
    resend: 0,
  });
  assert.deepEqual(otpRemaining(issued, issued + 300000), {
    valid: 0,
    resend: 0,
  });
  assert.equal(formatOtpTime(180), "3:00");
  assert.equal(formatOtpTime(9), "0:09");
});

test("추가 프로필 미응답은 최초 인터뷰 저장 후에도 남은 질문에 포함된다", async () => {
  const { remainingQuestions, profileQuestions } =
    await import("./questions.ts");
  const partial = {
    name: "가상",
    phone: "01000001111",
    story_2: "없음",
    PREFERRED_TASKS: ["상관없음"],
  };
  const remaining = remainingQuestions(partial);
  assert.ok(remaining.some((q) => q.code === "birth_date"));
  assert.ok(remaining.some((q) => q.code === "WALK_DURATION"));
  assert.ok(
    !remaining.some((q) =>
      ["name", "story_2", "PREFERRED_TASKS"].includes(q.code),
    ),
  );
  assert.equal(
    new Set(profileQuestions.map((q) => q.code)).size,
    profileQuestions.length,
  );
  const filled = Object.fromEntries(
    profileQuestions.map((q) => [q.code, "아니오"]),
  );
  assert.deepEqual(remainingQuestions(filled), []);
});

test("완성하기는 저장/초안 응답을 건너뛰고 미응답 필수 질문만 제공한다", async () => {
  const { resumeAnswers, pendingInterviewSteps } =
    await import("./interview-queue.ts");
  const steps = [
    {
      question: { code: "name", label: "성명", type: "text", required: true },
      stage: 1,
    },
    {
      question: {
        code: "regions",
        label: "지역",
        type: "multi",
        required: true,
      },
      stage: 4,
    },
    {
      question: {
        code: "birth_date",
        label: "생년월일",
        type: "date",
        required: true,
      },
      stage: 12,
    },
    { question: { code: "optional", label: "선택", type: "text" }, stage: 13 },
  ];
  const merged = resumeAnswers(
    { name: "저장된 성명" },
    { name: "이전 초안 성명", regions: ["대전 중구"] },
  );
  assert.equal(merged.name, "저장된 성명");
  assert.deepEqual(
    pendingInterviewSteps(steps, merged, true).map((s) => s.question.code),
    ["birth_date"],
  );
  merged.birth_date = "1950-01-01";
  assert.deepEqual(
    pendingInterviewSteps(steps, merged, true).map((s) => s.question.code),
    ["optional"],
  );
  merged.optional = "추가 답변";
  assert.deepEqual(pendingInterviewSteps(steps, merged, true), []);
});

test("deadlines use the end of a Korean calendar day and reject invalid dates", async () => {
  const { seniorDeadline } = await import("./deadline.ts");
  const deadline = seniorDeadline(
    "2026-11-29",
    Date.parse("2026-11-29T14:59:59Z"),
  );
  assert.equal(deadline.value, "2026-11-29T14:59:59.999Z");
  assert.equal(deadline.expired, false);
  assert.equal(
    seniorDeadline("2026-11-29", Date.parse("2026-11-29T15:00:00Z")).expired,
    true,
  );
  assert.equal(
    seniorDeadline("2026-11-29T09:00").value,
    "2026-11-29T00:00:00.000Z",
  );
  for (const invalid of [
    undefined,
    "",
    "2026-02-30",
    "1999999-11-28",
    "invalid",
  ])
    assert.equal(seniorDeadline(invalid), null);
});

test("declining profile publication saves interview answers privately; agreeing records consent separately", async () => {
  const { interviewCommit } = await import("./interview-save.ts");
  const original = {
    answers: { name: "이전 답변" },
    consentHistory: [],
    publicShared: true,
    publicFields: ["업무 역량"],
  };
  const answers = { name: "새 답변", story_2: "맡아 한 일" };
  const privateSave = interviewCommit(original, answers, false);
  assert.deepEqual(privateSave.answers, answers);
  assert.equal(privateSave.interviewSaved, true);
  assert.equal(privateSave.publicShared, false);
  assert.deepEqual(privateSave.publicFields, []);
  assert.equal(privateSave.consentHistory[0].subject, "프로필 공개 범위");
  const sharedSave = interviewCommit(original, answers, true);
  assert.equal(sharedSave.publicShared, true);
  assert.equal(sharedSave.publicFields.length, 3);
  assert.equal(original.consentHistory.length, 0);
  assert.equal(original.answers.name, "이전 답변");
});

test("published withdrawal is account-specific and ignores provisional matching results", async () => {
  const { publishedOutcome } = await import("./home-outcome.ts");
  const org = {
    profiles: { "S-SELF": { values: { phone: "01012341234" } } },
    matchResults: [{ seniorId: "S-SELF", reasonCode: "NO_LONGER_WILLING" }],
  };
  assert.equal(publishedOutcome(org, "01012341234"), null);
  org.profiles["S-SELF"].assignmentOutcome = {
    status: "unassigned",
    accountPhone: "01012341234",
    reasonCode: "NO_LONGER_WILLING",
  };
  assert.equal(
    publishedOutcome(org, "010-1234-1234").reasonCode,
    "NO_LONGER_WILLING",
  );
  assert.equal(publishedOutcome(org, "01099999999"), null);
  assert.equal(publishedOutcome(org, ""), null);
});
