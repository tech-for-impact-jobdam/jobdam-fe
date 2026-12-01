import test from "node:test";
import assert from "node:assert/strict";
import { initialValues, validate, toJob } from "./editor-model.ts";

const valid = () => ({
  ...initialValues(),
  title: "안내",
  region: "대전 중구",
  schedule: "월 오전",
  totalCapacity: "3",
  assignedCount: "1",
  tasks: "방문객 안내\n자료 정리",
});

test("rejects blank, negative, fractional, and excessive counts", () => {
  for (const value of ["", "-1", "1.5", "Infinity"])
    assert.ok(validate({ ...valid(), totalCapacity: value }).totalCapacity);
  for (const value of ["", "-1", "1.5", "4"])
    assert.ok(validate({ ...valid(), assignedCount: value }).assignedCount);
  assert.ok(validate({ ...valid(), title: "  " }).title);
  assert.ok(validate({ ...valid(), tasks: "\n " }).tasks);
});
test("computes vacancies and allows a fully assigned job", () => {
  assert.equal(toJob(valid(), "j-test").capacity, 2);
  assert.equal(toJob({ ...valid(), assignedCount: "3" }, "j-test").capacity, 0);
});
test("keeps incomplete requirements pending and clears pending state after completion", () => {
  const pending = toJob(valid(), "j-test");
  assert.equal(pending.status, "보완 필요");
  assert.ok(pending.missing);
  const completed = toJob(
    {
      ...valid(),
      officialEligibility: "사업 자격 확인",
      requiredConditions: "도구 사용",
    },
    "j-test",
  );
  assert.equal(completed.status, "조건 확인 완료");
  assert.equal(completed.missing, undefined);
});
test("normalizes form text and round-trips editing values", () => {
  const job = toJob(
    { ...valid(), title: " 안내 ", tasks: " 안내 \n\n 정리 " },
    "j-test",
  );
  assert.equal(job.title, "안내");
  assert.deepEqual(job.tasks, ["안내", "정리"]);
  assert.equal(initialValues(job).tasks, "안내\n정리");
  assert.equal(initialValues(job).assignedCount, "1");
});

test("does not clear a pending support condition on save", () => {
  const job = toJob(
    {
      ...valid(),
      officialEligibility: "공식 자격 확인",
      requiredConditions: "시각적 확인",
      support: "확인 필요",
    },
    "j-test",
  );
  assert.equal(job.status, "보완 필요");
});

test("starts both headcounts at zero but requires a positive total to save", () => {
  const values = initialValues();
  assert.equal(values.totalCapacity, "0");
  assert.equal(values.assignedCount, "0");
  assert.ok(validate(values).totalCapacity);
});
