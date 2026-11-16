import type { Answers } from "./questions";
const answered = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value.length > 0 : !!value?.trim();
// UI mock contract. 기관에서 확인하는 항목은 어르신 응답으로 자동 완료시키지 않는다.
// 전체 항목별 최종 매핑은 PRD/API 계약 확정 시 교체한다.
const requiredKeys = [
  "name",
  "phone",
  "birth_date",
  "address",
  "program_type",
  "regions",
  "WORK_DAYS",
  "WORK_SLOTS",
  "PREFERRED_TASKS",
  "AVOIDED_TASKS",
  "story_2",
  "COMMUTE_MAX_TIME",
  "COMMUTE_MODES",
  "WALK_DURATION",
  "WALK_STAIRS",
  "WALK_SLOPE",
  "POSTURE_STANDING",
  "POSTURE_SITTING",
  "POSTURE_BENDING",
  "CARRY_WEIGHT",
  "CARRY_REPEAT",
  "HAND_GENERAL",
  "HAND_FINE",
  "HAND_REPEAT",
  "VISION_CHECK",
  "COMM_SERVICE_EXPERIENCE",
  "COLLAB_EXPERIENCE",
  "RECORD_TASKS",
  "DIGITAL_TOOLS",
  "ENV_SUPPORT",
];
export function completion(
  answers: Answers,
  termsAt: string | null,
  verified = false,
) {
  const total = 35;
  const completed = verified
    ? total
    : requiredKeys.filter((key) => answered(answers[key])).length +
      (termsAt ? 1 : 0);
  return {
    completed,
    total,
    percent: Math.floor((completed / total) * 100),
    institutionPending: !verified,
  };
}
export function canAccept(status: string | undefined, checked: boolean) {
  return status === "PENDING" && checked;
}
