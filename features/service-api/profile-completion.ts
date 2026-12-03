import type { ProfileData } from "./profile-contracts";
type Completion = ProfileData["seniorProfile"]["completeness"];
type Fields = ProfileData["profileQuestions"]["fields"];
export function needsExperienceOnly(value: Completion): boolean {
  // Program type is now assigned by the institution, not an interview question.
  return (
    !value.isComplete &&
    value.missingBasicInfo.every((code) => code === "programType") &&
    value.missingFields.every((code) => code === "COMPETENCY") &&
    (value.missingFields.length > 0 || value.missingBasicInfo.length > 0)
  );
}
// Same denominator as BE completeness: three basic values plus required fields
// that have selectable items, or their separate region/experience input API.
export function completionPercent(
  value: Completion,
  fields: Fields,
): number | undefined {
  if (value.percent !== undefined) return value.percent;
  if (value.isComplete) return 100;
  if (!fields.length) return undefined;
  const required = fields.filter(
    (field) =>
      field.isRequired &&
      (field.code === "WORK_REGION" ||
        field.code === "COMPETENCY" ||
        field.questions.some((question) => question.items.length > 0)),
  );
  if (
    value.missingFields.some(
      (code) => !required.some((field) => field.code === code),
    )
  )
    return undefined;
  const total = 3 + required.length;
  const missing = value.missingBasicInfo.length + value.missingFields.length;
  if (missing > total) return undefined;
  return Math.floor(((total - missing) * 100) / total);
}
