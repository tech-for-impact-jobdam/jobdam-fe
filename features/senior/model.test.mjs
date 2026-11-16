import test from "node:test";
import assert from "node:assert/strict";
import { toggleOption, answered } from "./questions.ts";
import { completion, canAccept } from "./completion.ts";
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
test("모든 어르신 응답을 채워도 기관 확인 전에는 완료 판정하지 않는다", () => {
  const filled = new Proxy({}, { get: () => "예" });
  const value = completion(filled, "2026-11-16");
  assert.ok(value.percent < 100);
  assert.equal(value.institutionPending, true);
  assert.equal(completion({}, null, true).percent, 100);
});
test("대기 중 제안은 근무조건 확인 후에만 수락할 수 있다", () => {
  assert.equal(canAccept("PENDING", false), false);
  assert.equal(canAccept("PENDING", true), true);
  assert.equal(canAccept("ACCEPTED", true), false);
  assert.equal(canAccept("REJECTED", true), false);
});
