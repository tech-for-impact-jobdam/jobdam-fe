// Boundary adapter for the documented DB API and previous server responses.
// Only documented values are retained by the service response schema afterwards.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Dynamic wire boundary; normalized values are schema-validated before use.
type Row = Record<string, any>;
const object = (v: unknown): v is Row =>
  !!v && typeof v === "object" && !Array.isArray(v);
const id = (v: unknown) =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? String(v) : v;
const pick = (r: Row, keys: string[]) =>
  Object.fromEntries(
    keys.filter((k) => Object.hasOwn(r, k)).map((k) => [k, r[k]]),
  );
const detail = (v: unknown) =>
  object(v) ? pick(v, ["reasons", "unmet", "toCheck"]) : undefined;
function breakdown(v: unknown) {
  if (!object(v)) return undefined;
  const source = object(v.score?.breakdown) ? v.score.breakdown : v;
  return pick(source, [
    "skill",
    "preference",
    "region",
    "commute",
    "environment",
  ]);
}
function run(r: Row) {
  const value = pick(r, [
    "runId",
    "parentRunId",
    "recruitmentId",
    "operation",
    "status",
    "seniorCount",
    "jobCount",
    "seniorIds",
    "jobIds",
    "createdAt",
    "completedAt",
    "mock",
    "protectedSeniorCount",
    "protectedSeniorIds",
    "eligibleSeniorIds",
    "availableJobIds",
    "candidateCount",
    "resultCount",
  ]);
  value.runId = id(r.runId ?? r.id);
  for (const key of ["parentRunId", "recruitmentId"])
    if (key in value) value[key] = id(value[key]);
  for (const key of [
    "seniorIds",
    "jobIds",
    "protectedSeniorIds",
    "eligibleSeniorIds",
    "availableJobIds",
  ])
    if (Array.isArray(value[key])) value[key] = value[key].map(id);
  return value;
}
function candidate(r: Row) {
  const value = pick(r, [
    "candidateId",
    "runId",
    "seniorId",
    "jobId",
    "feasibility",
    "fitScore",
    "isExcluded",
    "exclusionReason",
    "exclusionNote",
    "mock",
    "senior",
    "job",
  ]);
  value.seniorId = id(r.senior?.id ?? r.seniorId);
  value.jobId = id(r.job?.id ?? r.jobId);
  value.candidateId = id(r.candidateId);
  value.runId = id(r.runId);
  const source = r.conditions ?? r.detail ?? r.scoreBreakdown;
  if (object(source)) {
    value.detail = detail(source);
    if (object(source.commute))
      value.commute = pick(source.commute, [
        "durationMinutes",
        "routeMode",
        "result",
      ]);
  }
  if (object(r.commute))
    value.commute = pick(r.commute, ["durationMinutes", "routeMode", "result"]);
  return value;
}
function result(r: Row) {
  const value = pick(r, [
    "resultId",
    "candidateId",
    "runId",
    "senior",
    "job",
    "outcome",
    "score",
    "isReviewed",
    "mock",
  ]);
  for (const key of ["resultId", "candidateId", "runId"])
    if (key in value) value[key] = id(value[key]);
  if (object(r.detail)) value.detail = detail(r.detail);
  if (object(r.scoreBreakdown))
    value.scoreBreakdown = breakdown(r.scoreBreakdown);
  return value;
}
export function matchingResponse(
  operation: string,
  raw: unknown,
  limit = 100,
  recruitmentId?: unknown,
): unknown {
  if (!object(raw)) return raw;
  if (operation === "matchingTargets") {
    const value = pick(raw, [
      "recruitments",
      "recruitmentId",
      "programType",
      "selectableSeniorCount",
      "selectableJobCapacity",
      "seniors",
      "jobs",
      "nextSeniorCursor",
      "nextJobCursor",
    ]);
    if (Array.isArray(value.jobs))
      value.jobs = value.jobs.map((r: Row) => ({
        ...r,
        jobNumber: r.jobNumber ?? null,
      }));
    // Some deployed versions return only recruitments, seniors and jobs.
    const selected = Array.isArray(value.recruitments)
      ? value.recruitments.find((r: Row) => r.id === recruitmentId)
      : undefined;
    value.recruitmentId ??= recruitmentId ?? null;
    value.programType ??= selected?.programType ?? null;
    if (
      Array.isArray(value.seniors) &&
      value.selectableSeniorCount === undefined
    )
      value.selectableSeniorCount = value.seniors.filter(
        (r: Row) => r.selectable === true,
      ).length;
    if (Array.isArray(value.jobs) && value.selectableJobCapacity === undefined)
      value.selectableJobCapacity = value.jobs.reduce(
        (total: number, r: Row) =>
          total + (r.selectable === true ? r.remainingCapacity : 0),
        0,
      );
    value.nextSeniorCursor ??= null;
    value.nextJobCursor ??= null;
    return value;
  }
  if (["createMatchingRun", "matchingRun"].includes(operation)) return run(raw);
  if (operation === "matchingRuns" && Array.isArray(raw.items))
    return { items: raw.items.map(run), nextCursor: raw.nextCursor ?? null };
  if (operation === "matchingCandidate") return candidate(raw);
  if (operation === "matchingResult") return result(raw);
  if (operation === "matchingCandidates" && Array.isArray(raw.items)) {
    const rows = raw.items.map(candidate),
      groups = new Map<string, Row[]>();
    for (const row of rows)
      groups.set(row.seniorId, [...(groups.get(row.seniorId) || []), row]);
    const counts = {
      feasibleSeniorCount: 0,
      infeasibleSeniorCount: 0,
      reviewSeniorCount: 0,
      totalCandidateCount: rows.length,
    };
    for (const group of groups.values()) {
      const active = group.filter((r) => !r.isExcluded);
      if (active.some((r) => r.feasibility === "FEASIBLE"))
        counts.feasibleSeniorCount++;
      else if (active.some((r) => r.feasibility === "REVIEW"))
        counts.reviewSeniorCount++;
      else counts.infeasibleSeniorCount++;
    }
    return {
      items: rows,
      nextCursor: raw.nextCursor ?? null,
      summary: raw.summary ?? counts,
      possiblyTruncated: !raw.summary && raw.items.length >= limit,
    };
  }
  if (operation === "matchingResults" && Array.isArray(raw.items)) {
    const rows = raw.items.map(result);
    return {
      items: rows,
      nextCursor: raw.nextCursor ?? null,
      summary: raw.summary ?? {
        assigned: rows.filter((r) => r.outcome === "ASSIGNED").length,
        unassigned: rows.filter((r) => r.outcome === "UNASSIGNED").length,
        jobTotals: [],
      },
      summaryDerived: !raw.summary,
      possiblyTruncated: !raw.summary && raw.items.length >= limit,
    };
  }
  if (operation === "matchingOffers" && Array.isArray(raw.items)) {
    const rows = raw.items.map((r: Row) =>
      pick(r, [
        "assignmentId",
        "senior",
        "job",
        "status",
        "responseDeadline",
        "rejectReason",
        "rejectReasonNote",
      ]),
    );
    return {
      items: rows,
      nextCursor: raw.nextCursor ?? null,
      summary: raw.summary ?? {
        total: rows.length,
        pendingApproval: rows.filter((r) => r.status === "PENDING_APPROVAL")
          .length,
        proposed: rows.filter((r) => r.status === "PROPOSED").length,
        accepted: rows.filter((r) => r.status === "ACCEPTED").length,
        rejected: rows.filter((r) => r.status === "REJECTED").length,
      },
      possiblyTruncated: !raw.summary && raw.items.length >= limit,
    };
  }
  if (
    [
      "patchMatchingCandidate",
      "confirmMatchingResult",
      "reviewMatchingRun",
      "approveMatchingRun",
      "sendMatchingOffers",
    ].includes(operation)
  ) {
    const value = { ...raw };
    for (const key of ["runId", "candidateId", "resultId"])
      if (key in value) value[key] = id(value[key]);
    return value;
  }
  return raw;
}
