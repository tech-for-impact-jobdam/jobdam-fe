import type { ProfileData, ProfileInputs } from "./profile-contracts";
import metadata from "./profile-metadata.json";
export type Definition =
  ProfileData["profileQuestions"]["fields"][number]["questions"][number];
export type AnswerRow =
  ProfileInputs["saveProfileAnswers"]["body"]["answers"][number];
export function dependentVisible(
  code: string,
  levels: Record<string, number | undefined>,
) {
  for (const [parent, rule] of Object.entries(metadata.dependencies))
    if (rule.child === code)
      return levels[parent] !== undefined && levels[parent] !== rule.skipLevel;
  return true;
}
// A question with multiple choices must send every item, including deselected zeros.
export function questionPayload(
  question: Definition,
  values: Record<string, number | undefined>,
  notes: Record<string, string>,
  stored: ProfileData["seniorProfile"]["answers"],
): AnswerRow[] {
  const rows = question.items
    .filter((item) => dependentVisible(item.code, values))
    .map((item) => {
      const level = values[item.code];
      if (level === undefined) throw Error("답변을 선택해 주세요.");
      const allowed =
        question.responseType === "MULTI_CHOICE" ||
        question.responseType === "YES_NO"
          ? [0, 1]
          : question.responseType === "SCALE_3"
            ? [0, 1, 2]
            : item.options.map((o) => o.level);
      if (!allowed.includes(level))
        throw Error("선택한 답변을 다시 확인해 주세요.");
      const old = stored.find((a) => a.itemCode === item.code);
      // Preserve unknown text on unchanged values; clear text when the answer becomes zero.
      return {
        itemCode: item.code,
        level,
        textValue:
          level === 0 ? null : (notes[item.code] ?? old?.textValue ?? null),
        source: "SELF" as const,
      };
    });
  if (
    question.responseType === "MULTI_CHOICE" &&
    rows.length !== question.items.length
  )
    throw Error("선택 항목을 다시 불러와 주세요.");
  return rows;
}
export function questionDone(
  q: Definition,
  answers: ProfileData["seniorProfile"]["answers"],
) {
  const levels = Object.fromEntries(answers.map((a) => [a.itemCode, a.level]));
  return q.items.every((item) => {
    const dependency = Object.entries(metadata.dependencies).find(
      ([, rule]) => rule.child === item.code,
    );
    if (dependency && levels[dependency[0]] === undefined) return false;
    if (!dependentVisible(item.code, levels)) return true;
    return levels[item.code] !== undefined;
  });
}
export function experiencePatch(
  values: Record<string, unknown>,
  original: Record<string, unknown>,
) {
  return Object.fromEntries(
    Object.keys(metadata.patch)
      .filter((k) => Object.hasOwn(values, k) && values[k] !== original[k])
      .map((k) => [k, values[k]]),
  );
}
export function changeAnswerLevel(
  code: string,
  level: number,
  values: Record<string, number | undefined>,
) {
  const next = { ...values, [code]: level };
  const dependency =
    metadata.dependencies[code as keyof typeof metadata.dependencies];
  if (dependency && level === dependency.skipLevel)
    delete next[dependency.child];
  return next;
}
export const basicLabels: Record<string, string> = {
  name: "이름",
  birthDate: "생년월일",
  postalCode: "우편번호",
  address: "사는 곳",
  addressDetail: "상세주소",
  emergencyContactRelation: "비상연락처 관계",
  emergencyContactPhone: "비상연락처 전화번호",
  educationLevel: "최종 학력",
  householdType: "가구 형태",
  programType: "참여 희망 사업",
  hasPriorParticipation: "이전 참여 경험",
  priorParticipationNote: "이전 참여 내용",
  availableFrom: "시작 가능일",
  preferredTaskNote: "하고 싶은 일을 더 알려주세요",
  avoidedTaskNote: "피하고 싶은 일을 더 알려주세요",
};

// Leaving an unfinished question must not prevent retaining earlier saved answers.
export function canSaveOnExit(
  kind: "basic" | "region" | "question" | "story",
  value: unknown,
  consent = true,
) {
  if (kind === "story")
    return typeof value === "string" && value.trim().length > 0 && consent;
  if (kind === "question")
    return (
      Array.isArray(value) &&
      value.length > 0 &&
      value.every((level) => Number.isInteger(level))
    );
  if (kind === "region")
    return value === true || (Array.isArray(value) && value.length > 0);
  return (
    value !== null && value !== undefined && String(value).trim().length > 0
  );
}
