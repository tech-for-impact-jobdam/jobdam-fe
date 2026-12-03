// DB matching boundary contract, verified against the 2026-12-04 run API.
export type MatchingInputs = {
  matchingTargets: {
    query?: { recruitmentId?: string };
    idempotencyKey?: string;
  };
  createMatchingRun: {
    body: {
      recruitmentId: string;
      seniorIds: Array<string>;
      jobIds: Array<string>;
      operation: "CHECK" | "OPTIMIZE" | "RECOMPUTE";
      parentRunId: string | null;
    };
    idempotencyKey?: string;
  };
  matchingRuns: {
    query?: { limit?: number };
    idempotencyKey?: string;
  };
  matchingRun: { params: { runId: string }; idempotencyKey?: string };
  matchingCandidates: {
    params: { runId: string };
    query?: { q?: string; limit?: number };
    idempotencyKey?: string;
  };
  matchingCandidate: {
    params: { runId: string; candidateId: string };
    idempotencyKey?: string;
  };
  patchMatchingCandidate: {
    params: { runId: string; candidateId: string };
    body: {
      isExcluded: boolean;
      exclusionReason:
        | "WORK_CONTENT"
        | "COMMUTE"
        | "SCHEDULE"
        | "PERFORMANCE"
        | "NO_LONGER_WILLING"
        | "OTHER"
        | null;
      exclusionNote: string | null;
    };
    idempotencyKey?: string;
  };
  matchingResults: {
    params: { runId: string };
    query?: { q?: string; limit?: number };
    idempotencyKey?: string;
  };
  matchingResult: {
    params: { runId: string; resultId: string };
    idempotencyKey?: string;
  };
  confirmMatchingResult: {
    params: { runId: string; resultId: string };
    body?: never;
    idempotencyKey?: string;
  };
  reviewMatchingRun: {
    params: { runId: string };
    body?: never;
    idempotencyKey?: string;
  };
  approveMatchingRun: {
    params: { runId: string };
    body?: never;
    idempotencyKey?: string;
  };
  sendMatchingOffers: {
    params: { runId: string };
    body: { responseDeadline: string; proposalNote: string | null };
    idempotencyKey?: string;
  };
  matchingOffers: {
    params: { runId: string };
    query?: { q?: string; limit?: number };
    idempotencyKey?: string;
  };
};
export type MatchingData = {
  matchingTargets: {
    recruitmentId: string | null;
    programType: string | null;
    recruitments?: Array<{
      id: string;
      code: string;
      name: string;
      programType: string;
    }>;
    selectableSeniorCount: number;
    selectableJobCapacity: number;
    seniors: Array<{
      id: string;
      name: string;
      employeeNumber: string | null;
      officialScore: number | null;
      programType?: string | null;
      selectable: boolean;
    }>;
    jobs: Array<{
      id: string;
      jobNumber: string | null;
      capacity?: number;
      occupiedCount?: number;
      status?: string;
      jobType?: string | null;
      title: string;
      remainingCapacity: number;
      programType?: string | null;
      selectable: boolean;
    }>;
    nextSeniorCursor: string | null;
    nextJobCursor: string | null;
  };
  createMatchingRun: {
    runId: string;
    parentRunId?: string | null;
    recruitmentId?: string;
    operation: "CHECK" | "OPTIMIZE" | "RECOMPUTE";
    status: "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";
    seniorCount: number;
    jobCount: number;
    protectedSeniorCount?: number;
    protectedSeniorIds?: string[];
    eligibleSeniorIds?: string[];
    availableJobIds?: string[];
    candidateCount?: number;
    resultCount?: number;
    seniorIds?: Array<string>;
    jobIds?: Array<string>;
    createdAt?: string;
    completedAt?: string | null;
    mock?: boolean;
  };
  matchingRuns: {
    items: Array<{
      runId: string;
      parentRunId?: string | null;
      recruitmentId?: string;
      operation: "CHECK" | "OPTIMIZE" | "RECOMPUTE";
      status: "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";
      seniorCount: number;
      jobCount: number;
      protectedSeniorCount?: number;
      protectedSeniorIds?: string[];
      eligibleSeniorIds?: string[];
      availableJobIds?: string[];
      candidateCount?: number;
      resultCount?: number;
      seniorIds?: Array<string>;
      jobIds?: Array<string>;
      createdAt?: string;
      completedAt?: string | null;
      mock?: boolean;
    }>;
    nextCursor: string | null;
  };
  matchingRun: {
    runId: string;
    parentRunId?: string | null;
    recruitmentId?: string;
    operation: "CHECK" | "OPTIMIZE" | "RECOMPUTE";
    status: "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";
    seniorCount: number;
    jobCount: number;
    protectedSeniorCount?: number;
    protectedSeniorIds?: string[];
    eligibleSeniorIds?: string[];
    availableJobIds?: string[];
    candidateCount?: number;
    resultCount?: number;
    seniorIds?: Array<string>;
    jobIds?: Array<string>;
    createdAt?: string;
    completedAt?: string | null;
    mock?: boolean;
  };
  matchingCandidates: {
    items: Array<{
      candidateId: string;
      runId: string;
      seniorId: string;
      jobId: string;
      senior?: { id: string; name: string; employeeNumber?: string | null };
      job?: { id: string; title: string };
      feasibility: "FEASIBLE" | "REVIEW" | "INFEASIBLE";
      fitScore?: number | null;
      isExcluded: boolean;
      exclusionReason?:
        | "WORK_CONTENT"
        | "COMMUTE"
        | "SCHEDULE"
        | "PERFORMANCE"
        | "NO_LONGER_WILLING"
        | "OTHER"
        | null;
      exclusionNote?: string | null;
      detail?: {
        reasons?: Array<string>;
        unmet?: Array<string>;
        toCheck?: Array<string>;
      };
      commute?: {
        result?: string;
        durationMinutes?: number | null;
        routeMode?: string | null;
      } | null;
      mock?: boolean;
    }>;
    nextCursor: string | null;
    possiblyTruncated?: boolean;
    summary: {
      feasibleSeniorCount: number;
      infeasibleSeniorCount: number;
      reviewSeniorCount: number;
      totalCandidateCount: number;
    };
  };
  matchingCandidate: {
    candidateId: string;
    runId: string;
    seniorId: string;
    jobId: string;
    senior?: { id: string; name: string; employeeNumber?: string | null };
    job?: { id: string; title: string };
    feasibility: "FEASIBLE" | "REVIEW" | "INFEASIBLE";
    fitScore?: number | null;
    isExcluded: boolean;
    exclusionReason?:
      | "WORK_CONTENT"
      | "COMMUTE"
      | "SCHEDULE"
      | "PERFORMANCE"
      | "NO_LONGER_WILLING"
      | "OTHER"
      | null;
    exclusionNote?: string | null;
    detail?: {
      reasons?: Array<string>;
      unmet?: Array<string>;
      toCheck?: Array<string>;
    };
    commute?: {
      result?: string;
      durationMinutes?: number | null;
      routeMode?: string | null;
    } | null;
    mock?: boolean;
  };
  patchMatchingCandidate: {
    runId: string;
    candidateId: string;
    isExcluded: boolean;
    exclusionReason?:
      | "WORK_CONTENT"
      | "COMMUTE"
      | "SCHEDULE"
      | "PERFORMANCE"
      | "NO_LONGER_WILLING"
      | "OTHER"
      | null;
    exclusionNote?: string | null;
    updatedAt?: string;
    mock?: boolean;
  };
  matchingResults: {
    summaryDerived?: boolean;
    items: Array<{
      resultId: string;
      candidateId?: string | null;
      runId?: string;
      senior: { id: string; name: string; employeeNumber?: string | null };
      job: { id: string; title: string } | null;
      outcome: "ASSIGNED" | "UNASSIGNED";
      score: number | null;
      isReviewed: boolean;
      detail?: {
        reasons?: Array<string>;
        unmet?: Array<string>;
        toCheck?: Array<string>;
      };
      scoreBreakdown?: {
        skill?: number | null;
        preference?: number | null;
        region?: number | null;
        commute?: number | null;
        environment?: number | null;
      };
      mock?: boolean;
    }>;
    nextCursor: string | null;
    possiblyTruncated?: boolean;
    summary: {
      assigned: number;
      unassigned: number;
      jobTotals: Array<{
        jobId: string;
        title: string;
        assigned: number;
        capacity: number;
        remaining: number;
      }>;
    };
  };
  matchingResult: {
    resultId: string;
    candidateId?: string | null;
    runId?: string;
    senior: { id: string; name: string; employeeNumber?: string | null };
    job: { id: string; title: string } | null;
    outcome: "ASSIGNED" | "UNASSIGNED";
    score: number | null;
    isReviewed: boolean;
    detail?: {
      reasons?: Array<string>;
      unmet?: Array<string>;
      toCheck?: Array<string>;
    };
    scoreBreakdown?: {
      skill?: number | null;
      preference?: number | null;
      region?: number | null;
      commute?: number | null;
      environment?: number | null;
    };
    mock?: boolean;
  };
  confirmMatchingResult: {
    resultId: string;
    runId: string;
    isReviewed: boolean;
    updatedAt?: string;
    mock?: boolean;
  };
  reviewMatchingRun: {
    runId: string;
    reviewed: boolean;
    reviewedResultCount: number;
    reviewedAt?: string;
    mock?: boolean;
  };
  approveMatchingRun: {
    runId: string;
    approved: boolean;
    assignmentCount: number;
    jobAssignmentStatus?: "PENDING_APPROVAL";
    approvedAt?: string;
    mock?: boolean;
  };
  sendMatchingOffers: {
    runId: string;
    offerStatus: "PROPOSED";
    offerCount: number;
    responseDeadline: string;
    mock?: boolean;
  };
  matchingOffers: {
    items: Array<{
      assignmentId: string;
      senior: { id: string; name: string; employeeNumber?: string | null };
      job: { id: string; title: string };
      status:
        "PENDING_APPROVAL" | "PROPOSED" | "ACCEPTED" | "REJECTED" | "CANCELED";
      responseDeadline: string | null;
      rejectReason: string | null;
      rejectReasonNote?: string | null;
    }>;
    nextCursor: string | null;
    possiblyTruncated?: boolean;
    summary: {
      total: number;
      pendingApproval: number;
      proposed: number;
      accepted: number;
      rejected: number;
    };
  };
};
