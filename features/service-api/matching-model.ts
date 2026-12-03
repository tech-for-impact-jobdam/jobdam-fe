import type { MatchingData, MatchingInputs } from "./matching-contracts";
export const matchingReasonLabels = {
  WORK_CONTENT: "업무 내용",
  COMMUTE: "통근",
  SCHEDULE: "근무 일정",
  PERFORMANCE: "수행 역량",
  NO_LONGER_WILLING: "지원 철회",
  OTHER: "기타",
} as const;
export function matchingDeadline(value: string, now = Date.now()) {
  // datetime-local is a Korean work schedule, independent of the device timezone.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))
    throw Error("응답 기한을 입력해 주세요.");
  const result = value + ":00+09:00";
  const date = new Date(result);
  if (
    !Number.isFinite(date.getTime()) ||
    date.getTime() <= now ||
    new Date(date.getTime() + 9 * 3600000).toISOString().slice(0, 16) !== value
  )
    throw Error("응답 기한은 현재보다 이후의 올바른 날짜로 입력해 주세요.");
  return result;
}
export function matchingExclusion(
  excluded: boolean,
  reason: string,
  note: string,
): MatchingInputs["patchMatchingCandidate"]["body"] {
  if (!excluded)
    return { isExcluded: false, exclusionReason: null, exclusionNote: null };
  if (!Object.hasOwn(matchingReasonLabels, reason))
    throw Error("제외 사유를 선택해 주세요.");
  if (reason === "OTHER" && !note.trim())
    throw Error("기타 사유를 입력해 주세요.");
  return {
    isExcluded: true,
    exclusionReason: reason as keyof typeof matchingReasonLabels,
    exclusionNote: reason === "OTHER" ? note.trim() : null,
  };
}
export function matchingPeopleSummary(
  rows: MatchingData["matchingCandidates"]["items"],
) {
  const groups = new Map<string, typeof rows>();
  rows.forEach((row) =>
    groups.set(row.seniorId, [...(groups.get(row.seniorId) || []), row]),
  );
  return [...groups.values()].reduce(
    (counts, group) => {
      const active = group.filter((row) => !row.isExcluded);
      if (active.some((row) => row.feasibility === "FEASIBLE"))
        counts.feasible++;
      else if (active.some((row) => row.feasibility === "REVIEW"))
        counts.review++;
      else counts.infeasible++;
      return counts;
    },
    { feasible: 0, review: 0, infeasible: 0 },
  );
}
export function matchingCandidateGroups(
  rows: MatchingData["matchingCandidates"]["items"],
  seniorIds: string[] = [],
) {
  const groups = {
    feasible: [] as Array<{
      seniorId: string;
      candidates: typeof rows;
      reasons: string[];
    }>,
    infeasible: [] as Array<{
      seniorId: string;
      candidates: typeof rows;
      reasons: string[];
    }>,
  };
  for (const seniorId of new Set([
    ...seniorIds,
    ...rows.map((row) => row.seniorId),
  ])) {
    const candidates = rows.filter((row) => row.seniorId === seniorId);
    const feasible = candidates.filter(
      (row) => !row.isExcluded && row.feasibility === "FEASIBLE",
    );
    const reasons = [
      ...new Set(
        candidates.flatMap((row) => [
          ...(row.detail?.unmet || []),
          ...(row.detail?.toCheck || []),
          ...(row.detail?.reasons || []),
          ...(row.isExcluded
            ? [
                matchingReasonLabels[
                  row.exclusionReason as keyof typeof matchingReasonLabels
                ] || "조합 제외",
              ]
            : []),
          ...(row.feasibility === "REVIEW" ? ["검토 필요"] : []),
        ]),
      ),
    ];
    groups[feasible.length ? "feasible" : "infeasible"].push({
      seniorId,
      candidates: feasible.length ? feasible : candidates,
      reasons,
    });
  }
  return groups;
}
export function canReviewMatching(
  rows: MatchingData["matchingResults"]["items"],
) {
  return (
    rows.some((row) => row.outcome === "ASSIGNED") &&
    rows
      .filter((row) => row.outcome === "ASSIGNED")
      .every((row) => row.isReviewed)
  );
}
export function matchingRunInput(
  run: MatchingData["matchingRun"],
  operation: "OPTIMIZE" | "RECOMPUTE",
): MatchingInputs["createMatchingRun"]["body"] {
  if (!run.recruitmentId || !run.seniorIds?.length || !run.jobIds?.length)
    throw Error(
      "실행 대상을 복원하지 못했습니다. 대상 선택으로 돌아가 주세요.",
    );
  if (operation === "RECOMPUTE" && run.operation === "CHECK")
    throw Error("가배정 계산 이후에 재계산할 수 있습니다.");
  if (operation === "OPTIMIZE" && run.operation !== "CHECK")
    throw Error("필수조건 검사 결과를 기준으로 계산해 주세요.");
  if (run.status !== "COMPLETED")
    throw Error("완료된 실행을 기준으로 계산해 주세요.");
  return {
    recruitmentId: run.recruitmentId,
    seniorIds: run.seniorIds,
    jobIds: run.jobIds,
    operation,
    parentRunId: run.runId,
  };
}
