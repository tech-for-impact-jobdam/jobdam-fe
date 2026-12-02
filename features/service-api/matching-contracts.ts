// Temporary BE matching contract, verified against PR #24 and its implementation.
export type MatchingInputs = {
  matchingTargets: {
    query?: { recruitmentId?: string; limit?: number };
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
    idempotencyKey: string;
  };
  matchingRuns: {
    query?: { q?: string; limit?: number; cursor?: string };
    idempotencyKey?: string;
  };
  matchingRun: { params: { runId: string }; idempotencyKey?: string };
  matchingCandidates: {
    params: { runId: string };
    query?: { q?: string; limit?: number; cursor?: string };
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
    idempotencyKey: string;
  };
  matchingResults: {
    params: { runId: string };
    query?: { q?: string; limit?: number; cursor?: string };
    idempotencyKey?: string;
  };
  matchingResult: {
    params: { runId: string; resultId: string };
    idempotencyKey?: string;
  };
  confirmMatchingResult: {
    params: { runId: string; resultId: string };
    body: Record<string, never>;
    idempotencyKey: string;
  };
  reviewMatchingRun: {
    params: { runId: string };
    body: Record<string, never>;
    idempotencyKey: string;
  };
  approveMatchingRun: {
    params: { runId: string };
    body: Record<string, never>;
    idempotencyKey: string;
  };
  sendMatchingOffers: {
    params: { runId: string };
    body: { responseDeadline: string; proposalNote: string | null };
    idempotencyKey: string;
  };
  matchingOffers: {
    params: { runId: string };
    query?: { q?: string; limit?: number; cursor?: string };
    idempotencyKey?: string;
  };
};
export type MatchingData = {
  matchingTargets: {
    recruitmentId: string;
    programType: string;
    selectableSeniorCount: number;
    selectableJobCapacity: number;
    seniors: Array<{
      id: string;
      name: string;
      employeeNumber: string | null;
      officialScore: number | null;
      selectable: boolean;
    }>;
    jobs: Array<{
      id: string;
      jobNumber: string;
      title: string;
      remainingCapacity: number;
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
        durationMinutes?: number | null;
        routeMode?: string | null;
      } | null;
      mock?: boolean;
    }>;
    nextCursor: string | null;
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
      };
      mock?: boolean;
    }>;
    nextCursor: string | null;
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
    }>;
    nextCursor: string | null;
    summary: {
      total: number;
      pendingApproval: number;
      proposed: number;
      accepted: number;
      rejected: number;
    };
  };
};
