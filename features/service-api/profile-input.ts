// Additional PR #17 rules beyond the generated JSON schema.
export function validProfileInput(
  operation: string,
  body: unknown,
  now = new Date(),
) {
  const input = body as Record<string, unknown> | undefined;
  if (!input) return true;
  if (
    operation === "createMatchingRun" &&
    ((input.operation !== "CHECK" && !input.parentRunId) ||
      (input.operation === "CHECK" && input.parentRunId != null))
  )
    return false;
  if (operation === "patchMatchingCandidate") {
    if (
      input.isExcluded === false &&
      (input.exclusionReason !== null || input.exclusionNote !== null)
    )
      return false;
    if (
      input.isExcluded === true &&
      (!input.exclusionReason ||
        (input.exclusionReason === "OTHER" &&
          (typeof input.exclusionNote !== "string" ||
            !input.exclusionNote.trim())))
    )
      return false;
  }
  if (
    operation === "sendMatchingOffers" &&
    (typeof input.responseDeadline !== "string" ||
      !Number.isFinite(Date.parse(input.responseDeadline)) ||
      Date.parse(input.responseDeadline) <= now.getTime())
  )
    return false;
  const today = new Date(now.getTime() + 9 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const calendar = (value: unknown) =>
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value + "T00:00:00Z")) &&
    new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value;
  if (operation === "saveBasicInfo") {
    for (const k of ["birthDate", "availableFrom"])
      if (input[k] != null && !calendar(input[k])) return false;
    if (typeof input.birthDate === "string" && input.birthDate >= today)
      return false;
    if (
      typeof input.emergencyContactPhone === "string" &&
      !/^\d{9,11}$/.test(input.emergencyContactPhone.replace(/-/g, ""))
    )
      return false;
  }
  if (
    operation === "saveProfileRegions" &&
    input.regionAny === true &&
    Array.isArray(input.regionIds) &&
    input.regionIds.length
  )
    return false;
  if (operation === "saveProfileAnswers" && Array.isArray(input.answers)) {
    const codes = input.answers.map((a: { itemCode: string }) =>
      a.itemCode.trim(),
    );
    if (new Set(codes).size !== codes.length || codes.some((code) => !code))
      return false;
  }
  const experiences =
    operation === "createExperiences" && Array.isArray(input.experiences)
      ? input.experiences
      : operation === "saveExperience"
        ? [input]
        : [];
  for (const record of experiences) {
    if (typeof record.title === "string" && !record.title.trim()) return false;
    if (
      typeof record.acquiredYear === "number" &&
      record.acquiredYear > Number(today.slice(0, 4))
    )
      return false;
    if (operation === "createExperiences") {
      const type = record.experienceType;
      if (record.periodRange != null && !["CAREER", "LIFE"].includes(type))
        return false;
      if (
        record.acquiredYear != null &&
        !["EDUCATION", "LICENSE"].includes(type)
      )
        return false;
      if (record.periodNote != null && type !== "EDUCATION") return false;
      if ((record.source === "INTERVIEW") !== (record.interviewId != null))
        return false;
    }
  }
  return true;
}
