import { SENIOR_STORAGE_KEY, syncCommittedSenior } from "./profile-history.mjs";
import {
  createBusinessScreens,
  BUSINESS_TITLES,
} from "../business/screens.mjs";

let agencyDatasetCache;
export const ORG_STORAGE_KEY = "jobdam:demo:org-workspace:v2";
export const ORG_ROUTES = {
  "ORG-LOGIN": "/org/login",
  "ORG-JOIN": "/org/join",
  "ORG-TERMS": "/org/terms",
  "ORG-01": "/org",
  "ORG-02": "/org/talents",
  "ORG-04": "/org/jobs",
  "ORG-05": "/org/jobs/new",
  "ORG-07": "/org/matching",
  "ORG-09": "/org/inquiries",
  "ORG-SETTINGS": "/org/settings",
};
// The React host owns routing and lifetime. All queries/listeners stay inside its root.
export function createAgencyWorkspace(root, options = {}) {
  function matchingFingerprintExclusions(flow) {
    try {
      const exclusions = JSON.parse(flow.fingerprint).exclusions;
      if (!Array.isArray(exclusions)) return null;
      bindMatchingFlowWithdrawalAccounts(flow, exclusions);
      return exclusions;
    } catch {
      return null;
    }
  }
  function matchingExclusionAccountPhone() {
    return String(
      state.seniorAccountPhone || state.profiles[SELF_ID]?.values.phone || "",
    ).replace(/\D/g, "");
  }
  function bindMatchingFlowWithdrawalAccounts(
    flow,
    extraRecords = [],
    phone = matchingExclusionAccountPhone(),
  ) {
    const missing = [
      ...(flow.exclusions || []),
      ...(flow.appliedExclusions || []),
      ...extraRecords,
    ].filter(
      (record) =>
        record.seniorId === SELF_ID &&
        record.category === "NO_LONGER_WILLING" &&
        !record.accountPhone,
    );
    if (!missing.length) return;
    let originalPhone = "";
    try {
      originalPhone =
        JSON.parse(flow.fingerprint).profiles?.find(
          (profile) => profile?.id === SELF_ID,
        )?.values.phone || "";
    } catch {}
    const owner = String(originalPhone || phone || "").replace(/\D/g, "");
    if (!owner) return;
    for (const record of missing) record.accountPhone = owner;
  }
  function matchingExclusionFlows() {
    const active = state.matchingFlow,
      others = Object.entries(state.matchingByType || {})
        .filter(([type]) => type !== active?.type)
        .map(([, entry]) => entry.flow)
        .filter(Boolean);
    return active ? [active, ...others] : others;
  }
  function bindMatchingWithdrawalAccounts(
    phone = matchingExclusionAccountPhone(),
  ) {
    for (const flow of matchingExclusionFlows()) {
      ensureMatchingExclusionSnapshot(flow);
      bindMatchingFlowWithdrawalAccounts(flow, [], phone);
    }
  }
  function matchingExclusionAppliesToProfile(
    record,
    profileOrId = record.seniorId,
  ) {
    const id = typeof profileOrId === "string" ? profileOrId : profileOrId?.id;
    if (record.seniorId !== id) return false;
    if (id !== SELF_ID) return true;
    if (record.accountPhone)
      return record.accountPhone === matchingExclusionAccountPhone();
    return record.category !== "NO_LONGER_WILLING";
  }
  function ensureMatchingExclusionSnapshot(flow) {
    // Older saved plans already contain the exclusions used for their last
    // calculation in the fingerprint. Never migrate the editable pending list.
    if (!Array.isArray(flow.appliedExclusions))
      flow.appliedExclusions = clone(
        ["result", "approved", "offered"].includes(flow.stage)
          ? matchingFingerprintExclusions(flow) || []
          : [],
      );
    bindMatchingFlowWithdrawalAccounts(flow);
  }
  function matchingAppliedExclusions(flow = matchingFlow()) {
    ensureMatchingExclusionSnapshot(flow);
    return flow.appliedExclusions.filter((record) =>
      matchingExclusionAppliesToProfile(record),
    );
  }
  function matchingWithdrawalRecords(seniorId, usePending = false) {
    const active = state.matchingFlow;
    return matchingExclusionFlows().flatMap((flow) => {
      ensureMatchingExclusionSnapshot(flow);
      return (
        usePending && flow === active
          ? flow.exclusions || []
          : matchingAppliedExclusions(flow)
      ).filter(
        (record) =>
          record.seniorId === seniorId &&
          record.category === "NO_LONGER_WILLING" &&
          matchingExclusionAppliesToProfile(record, seniorId),
      );
    });
  }
  function matchingParticipationWithdrawn(profileOrId) {
    return (
      matchingWithdrawalRecords(
        typeof profileOrId === "string" ? profileOrId : profileOrId?.id,
      ).length > 0
    );
  }
  function matchingCalculationWithdrawal(seniorId) {
    return matchingWithdrawalRecords(seniorId, true).length > 0;
  }
  function matchingExclusionKey(record) {
    return JSON.stringify([
      record.seniorId,
      record.jobId,
      ...(record.seniorId === SELF_ID && record.accountPhone
        ? [record.accountPhone]
        : []),
    ]);
  }
  function matchingExclusionValue(record) {
    return JSON.stringify([
      record.category,
      String(record.reason || "").trim(),
    ]);
  }
  function matchingExclusionChanges(flow = matchingFlow()) {
    const applied = matchingAppliedExclusions(flow),
      current = flow.exclusions || [];
    const previous = new Map(
      applied.map((record, appliedIndex) => [
        matchingExclusionKey(record),
        { record, appliedIndex },
      ]),
    );
    const next = new Set(
        current
          .filter((record) => matchingExclusionAppliesToProfile(record))
          .map(matchingExclusionKey),
      ),
      added = [],
      removed = [],
      updated = [];
    current.forEach((record, index) => {
      if (!matchingExclusionAppliesToProfile(record)) return;
      const old = previous.get(matchingExclusionKey(record));
      if (!old) added.push({ ...record, index });
      else if (
        matchingExclusionValue(record) !== matchingExclusionValue(old.record)
      )
        updated.push({
          ...record,
          index,
          appliedIndex: old.appliedIndex,
          previous: clone(old.record),
        });
    });
    applied.forEach((record, appliedIndex) => {
      if (!next.has(matchingExclusionKey(record)))
        removed.push({ ...record, appliedIndex });
    });
    return { added, removed, updated };
  }
  function matchingExclusionsEquivalent(left, right) {
    const normalized = (records) =>
      records
        .map((record) => [
          matchingExclusionKey(record),
          matchingExclusionValue(record),
        ])
        .sort((a, b) => a[0].localeCompare(b[0]));
    return (
      JSON.stringify(normalized(left)) === JSON.stringify(normalized(right))
    );
  }
  function matchingCalculationParticipant(p) {
    return (
      !!p &&
      !matchingProfileExclusion(p, false) &&
      participationType(p) === matchingType() &&
      !activeProposal(p.id)
    );
  }
  function matchingAppliedPairExclusion(seniorId, jobId) {
    return matchingAppliedExclusions().find(
      (e) => e.seniorId === seniorId && e.jobId === jobId,
    );
  }
  function matchingPairExclusionChange(seniorId, jobId) {
    const changes = matchingExclusionChanges();
    for (const [kind, records] of Object.entries(changes))
      if (records.some((e) => e.seniorId === seniorId && e.jobId === jobId))
        return kind;
    return "";
  }
  function matchingExclusionAction(command, e) {
    return (
      command +
      ":" +
      encodeURIComponent(e.seniorId) +
      ":" +
      encodeURIComponent(e.jobId)
    );
  }
  function matchingPendingExclusions() {
    const changes = matchingExclusionChanges(),
      records = Object.entries(changes).flatMap(([kind, items]) =>
        items.map((item) => ({ ...item, kind })),
      );
    if (!records.length) return "";
    const d = state.drafts["ORG-07"] || {},
      page = matchPage(records, d["match-pending-exclusion-page"]);
    const rows = page.items.map((e) => [
      esc(state.profiles[e.seniorId]?.values.name || e.seniorId) +
        " → " +
        esc(state.jobs.find((job) => job.id === e.jobId)?.title || e.jobId),
      badge(
        e.kind === "removed"
          ? "제외 해제 예정"
          : e.kind === "updated"
            ? "제외 사유 변경 예정"
            : "제외 예정",
        "warn",
      ),
      esc(matchingExclusionText(e)),
      action(
        e.kind === "removed"
          ? "해제 취소"
          : e.kind === "updated"
            ? "변경 취소"
            : "제외 취소",
        matchingExclusionAction(
          e.kind === "added" ? "restoreMatchPair" : "cancelRestoreMatchPair",
          e,
        ),
      ),
    ]);
    return (
      '<section class="box match-pending-exclusions" id="match-pending-exclusions" tabindex="-1"><div class="match-section-head"><h3>제외 변경사항</h3>' +
      badge("재계산 대기 " + records.length + "건", "warn") +
      '</div><p class="muted">전체 재계산 후 미배정·제외 현황에 반영됩니다.</p>' +
      table(["조합", "변경 예정", "사유", "변경"], rows) +
      matchPager(page, "matchPendingExclusionPage", "건", "제외 변경사항") +
      "</section>"
    );
  }
  const MATCH_EXCLUSION_REASONS = {
    WORK_CONTENT: "업무 내용",
    COMMUTE: "출퇴근",
    SCHEDULE: "근무 일정",
    PERFORMANCE: "업무 수행",
    NO_LONGER_WILLING: "참여 의사 철회",
    OTHER: "기타",
  };
  function matchingExclusionText(record) {
    const known = Object.hasOwn(MATCH_EXCLUSION_REASONS, record.category),
      label = known
        ? MATCH_EXCLUSION_REASONS[record.category]
        : record.category;
    const detail =
      !known || record.category === "OTHER"
        ? String(record.reason || "").trim()
        : "";
    return [label, detail].filter(Boolean).join(" · ");
  }
  function restoreMatchingCandidates(flow) {
    const current = matchingFingerprint();
    if (flow.fingerprint === current)
      return allMatchCandidates(flow.ids, flow.jobIds);
    if (!flow.exclusionsPending) return [];
    // Preserve the last inspected candidate list while exclusion edits await one
    // explicit recalculation. Other changed inputs must still invalidate it.
    try {
      const previous = JSON.parse(flow.fingerprint),
        next = JSON.parse(current),
        originalExclusions = previous.exclusions;
      delete previous.exclusions;
      delete next.exclusions;
      if (
        !Array.isArray(originalExclusions) ||
        JSON.stringify(previous) !== JSON.stringify(next)
      )
        return [];
      const pendingExclusions = flow.exclusions;
      try {
        flow.exclusions = originalExclusions;
        return allMatchCandidates(flow.ids, flow.jobIds);
      } finally {
        flow.exclusions = pendingExclusions;
      }
    } catch {
      return [];
    }
  }
  function markMatchingExclusionsChanged() {
    const f = matchingFlow();
    if (!["checked", "result", "approved"].includes(f.stage)) return false;
    const baseline = matchingFingerprintExclusions(f);
    f.exclusionsPending =
      !baseline || !matchingExclusionsEquivalent(f.exclusions, baseline);
    f.planConfirmed = false;
    // Undoing all pending edits restores the exact fingerprint, including the
    // original order and timestamps, without hiding other changed inputs.
    if (!f.exclusionsPending) f.exclusions = clone(baseline);
    if (f.stage === "approved") f.stage = "result";
    return true;
  }
  function matchingPairExclusion(seniorId, jobId) {
    return matchingFlow().exclusions.find(
      (e) =>
        e.seniorId === seniorId &&
        e.jobId === jobId &&
        matchingExclusionAppliesToProfile(e),
    );
  }
  function matchingCandidateBadge(c) {
    const change = matchingPairExclusionChange(c.seniorId, c.jobId);
    return change
      ? matchBadge(c.status) +
          badge(
            change === "removed"
              ? "제외 해제 예정"
              : change === "updated"
                ? "제외 사유 변경 예정"
                : "제외 예정",
            "warn",
          )
      : matchingAppliedPairExclusion(c.seniorId, c.jobId)
        ? badge("제외됨", "warn")
        : matchBadge(c.status);
  }
  function matchingResultReason(result, overview = matchingOverview()) {
    const exclusions = overview.exclusionReasonsBySenior.get(result?.seniorId);
    return exclusions?.length
      ? exclusions
          .map(
            (exclusion) =>
              matchJobName(exclusion.jobId) + " · " + exclusion.reason,
          )
          .join(" / ")
      : result?.reason ||
          overview.groups.find(
            (group) =>
              group.id === overview.reasonBySenior.get(result?.seniorId),
          )?.label ||
          "가배정된 일자리가 없습니다.";
  }
  function matchingExclusionDraft() {
    const d = (state.drafts["ORG-08"] ||= {}),
      category = d["match-reason-category"];
    // Update only an unfinished form; recorded exclusions and plan fingerprints stay intact.
    if (category && !Object.hasOwn(MATCH_EXCLUSION_REASONS, category)) {
      const code = Object.keys(MATCH_EXCLUSION_REASONS).find(
        (key) => MATCH_EXCLUSION_REASONS[key] === category,
      );
      if (code) d["match-reason-category"] = code;
      else if (category === "선택해 주세요") delete d["match-reason-category"];
      else {
        d["match-reason-category"] = "OTHER";
        d["match-reason"] = [category, d["match-reason"]]
          .filter(Boolean)
          .join(" · ");
      }
    }
    return d;
  }
  const JOB_TYPES = ["유형1", "유형2", "유형3"];
  function migrateWorkflowState(data) {
    const accounts = Object.values(data.seniorAccounts || {});
    for (const p of [
      ...Object.values(data.profiles || {}),
      ...accounts.map((a) => a.profile).filter(Boolean),
    ]) {
      p.history = (p.history || []).filter(
        (h) => fieldByKey(h.key)?.type === "consent",
      );
      if (p.agency) delete p.agency.tieRank;
    }
    for (const p of [
      ...(data.proposals || []),
      ...accounts.flatMap((a) => a.proposals || []),
    ]) {
      if (!p.responseNote && p.status !== "수락 대기")
        p.responseNote =
          p.history?.filter((h) => h.status === p.status).at(-1)?.note || "";
      delete p.history;
      delete p.matchingRun;
    }
    if (data.orgTab === "배정 이력") data.orgTab = "업무 프로필";
    if (data.drafts?.["ORG-03"]) delete data.drafts["ORG-03"]["tie-rank"];
    const f = data.matchingFlow;
    if (f) {
      for (const key of ["runs", "changes", "infoHistory", "decisions"])
        delete f[key];
      // Old mixed-type plans must be split before any new calculation or offer.
      if (f.version !== 4) {
        data.matchingByType = {};
        if (f.stage === "offered")
          for (const type of JOB_TYPES) {
            const proposalIds = (f.proposalIds || []).filter((id) => {
              const proposal = (data.proposals || []).find((p) => p.id === id);
              return (
                (proposal?.jobSnapshot?.type ||
                  data.jobs.find((j) => j.id === proposal?.jobId)?.type) ===
                type
              );
            });
            if (proposalIds.length)
              data.matchingByType[type] = {
                flow: {
                  ...newMatchingFlow(type),
                  stage: "offered",
                  round: f.round,
                  deadline: f.deadline,
                  proposalIds,
                },
                results: [],
                selection: [],
                draft: {},
              };
          }
        const first = data.matchingByType[JOB_TYPES[0]];
        data.matchingFlow = first ? clone(first.flow) : newMatchingFlow();
        data.matchResults = [];
        data.matchSelection = [];
        data.drafts["ORG-07"] = {};
        data.match = data.matchingFlow.stage === "setup" ? "setup" : "result";
        delete data.selectedMatchJob;
      }
      const current = data.matchingFlow;
      current.version = 4;
      delete current.holds;
      // Individual confirmations do not count as acknowledgement of the whole plan.
      current.planConfirmed = current.planConfirmed === true;
      if (current.stage === "approved" && !current.planConfirmed)
        current.stage = "result";
    }
  }
  function migrateAgencyReviewState(data) {
    // Keep saved answers, official selection and uploads when retiring staff review.
    const profiles = [
      ...Object.values(data.profiles || {}),
      ...Object.values(data.seniorAccounts || {})
        .map((account) => account.profile)
        .filter(Boolean),
    ];
    for (const p of profiles) {
      p.agency ||= newProfile(p.id).agency;
      for (const key of ["status", "note", "reviewer", "at"])
        delete p.agency[key];
      for (const meta of Object.values(p.meta || {}))
        for (const key of ["orgStatus", "reviewedBy", "reviewedAt"])
          delete meta[key];
      p.history = (p.history || []).filter(
        (entry) => entry.key !== "기관 확인",
      );
      for (const doc of p.documents || [])
        doc.status = doc.name ? "제출" : "미제출";
    }
    if (data.orgTab === "증빙·검증") data.orgTab = "제출서류·출처";
    if (data.drafts?.["ORG-02"]) delete data.drafts["ORG-02"].verification;
    for (const key of Object.keys(data.drafts?.["ORG-03"] || {}))
      if (
        ["org-verification", "review-note"].includes(key) ||
        key.startsWith("doc-")
      )
        delete data.drafts["ORG-03"][key];
    if (data.drafts?.["ORG-08"])
      delete data.drafts["ORG-08"]["condition-checked"];
    const matches = [
      ...(data.matchResults || []),
      ...Object.values(data.seniorAccounts || {}).flatMap(
        (account) => account.matches || [],
      ),
    ];
    for (const result of matches) delete result.reviewed;
  }
  const CONVERSATION_KEYS = ["role", "story", "tasks"];
  const AGENCY_DATASET_VERSION = "20261127-1000-750";
  const AGENCY_DATASET_COUNTS = [400, 400, 200];
  const AGENCY_DATASET_CAPACITIES = [300, 300, 150];
  function agencyDataset() {
    if (agencyDatasetCache) return agencyDatasetCache;
    const profiles = {},
      jobs = [],
      pattern = [0, 1, 2, 0, 1],
      perType = [0, 0, 0],
      templates = initialState().jobs.slice(0, 3);
    for (
      let i = 0;
      i < AGENCY_DATASET_COUNTS.reduce((sum, n) => sum + n, 0);
      i++
    ) {
      const typeIndex = pattern[i % pattern.length],
        ordinal = perType[typeIndex]++,
        id = "S-" + (101 + i);
      const name =
        ["박정호", "이순자", "정순희"][i] ||
        "가상 시니어 " + String(i + 1).padStart(4, "0");
      const p = seedProfile(id, name);
      p.demoPublicationId = id;
      p.participationType = JOB_TYPES[typeIndex];
      p.agency.selectionScore = 90 - (ordinal % 5) * 5;
      if (ordinal >= AGENCY_DATASET_COUNTS[typeIndex] * 0.92)
        p.values.days = ["화", "목"];
      profiles[id] = p;
    }
    for (
      let i = 0;
      i < AGENCY_DATASET_CAPACITIES.reduce((sum, n) => sum + n, 0) / 30;
      i++
    ) {
      const typeIndex = pattern[i % pattern.length],
        template = templates[typeIndex];
      jobs.push({
        ...clone(template),
        id: "J-" + String(i + 1).padStart(2, "0"),
        title: template.title + " · " + (i + 1) + "권역",
        type: JOB_TYPES[typeIndex],
        capacity: 30,
        occupied: 0,
      });
    }
    agencyDatasetCache = {
      profiles,
      jobs,
      serializedProfiles: Object.fromEntries(
        Object.entries(profiles).map(([id, p]) => [id, JSON.stringify(p)]),
      ),
    };
    return agencyDatasetCache;
  }
  function applyAgencyDataset(data) {
    const sample = agencyDataset();
    data.profiles = {
      ...clone(sample.profiles),
      [SELF_ID]: data.profiles?.[SELF_ID] || newProfile(SELF_ID),
    };
    data.jobs = clone(sample.jobs);
    data.agencyDatasetVersion = AGENCY_DATASET_VERSION;
    data.proposals = (data.proposals || []).filter(
      (p) => p.seniorId === SELF_ID,
    );
    data.selectedSenior = "S-101";
    data.selectedJob = "J-01";
    data.match = "setup";
    data.matchSelection = [];
    data.matchResults = [];
    data.matchingFlow = newMatchingFlow();
    data.matchingByType = {};
    delete data.selectedMatchJob;
    data.drafts ||= {};
    for (const id of ["ORG-02", "ORG-04", "ORG-05", "ORG-07", "ORG-08"])
      delete data.drafts[id];
    return data;
  }
  function restoreAgencyDataset(data) {
    if (data.agencyDatasetVersion !== AGENCY_DATASET_VERSION)
      return applyAgencyDataset(data);
    if (data.agencyPackedProfiles) {
      data.profiles = { ...clone(agencyDataset().profiles), ...data.profiles };
      for (const id of data.agencyPackedProfiles.removed || [])
        delete data.profiles[id];
      if (data.agencyPackedProfiles.order)
        data.profiles = Object.fromEntries(
          data.agencyPackedProfiles.order
            .filter((id) => data.profiles[id])
            .map((id) => [id, data.profiles[id]]),
        );
      delete data.agencyPackedProfiles;
    }
    for (const id of Object.keys(agencyDataset().profiles)) {
      if (data.profiles[id]) data.profiles[id].demoPublicationId = id;
    }
    return data;
  }
  function serializedState(data) {
    if (data.agencyDatasetVersion !== AGENCY_DATASET_VERSION)
      return JSON.stringify(data);
    // Store edits to generated profiles instead of 1,000 repeated sample records.
    const sample = agencyDataset(),
      profiles = Object.fromEntries(
        Object.entries(data.profiles).filter(
          ([id, p]) => sample.serializedProfiles[id] !== JSON.stringify(p),
        ),
      );
    const packFlow = (flow, results) => {
      if (!flow) return flow;
      const packed = { ...flow };
      if (flow.candidates?.length) {
        packed.candidates = [];
        packed.candidatesOmitted = true;
      }
      if (Object.hasOwn(flow, "resultFingerprint")) {
        packed.resultFingerprintMatches =
          flow.resultFingerprint === JSON.stringify(results);
        delete packed.resultFingerprint;
      }
      return packed;
    };
    const matchingByType = Object.fromEntries(
      Object.entries(data.matchingByType || {})
        .filter(([type]) => type !== data.matchingFlow?.type)
        .map(([type, entry]) => [
          type,
          { ...entry, flow: packFlow(entry.flow, entry.results) },
        ]),
    );
    return JSON.stringify({
      ...data,
      profiles,
      matchingFlow: packFlow(data.matchingFlow, data.matchResults),
      matchingByType,
      agencyPackedProfiles: {
        removed: Object.keys(sample.profiles).filter(
          (id) => !data.profiles[id],
        ),
        order: Object.keys(data.profiles),
      },
    });
  }
  function profileRegistrationComplete(p) {
    return !!p?.initialSaved && personalProgress(p).complete;
  }
  function mockParticipationType(id) {
    return JOB_TYPES[
      Array.from(String(id)).reduce(
        (sum, char) => sum + char.codePointAt(0),
        0,
      ) % JOB_TYPES.length
    ];
  }
  function participationType(p) {
    return profileRegistrationComplete(p)
      ? JOB_TYPES.includes(p.participationType)
        ? p.participationType
        : mockParticipationType(p.id)
      : "";
  }
  function participationTypeLabel(p) {
    return participationType(p) || "-";
  }
  function syncMockParticipationTypes(data) {
    for (const p of [
      ...Object.values(data.profiles || {}),
      ...Object.values(data.seniorAccounts || {})
        .map((a) => a.profile)
        .filter(Boolean),
    ]) {
      if (profileRegistrationComplete(p))
        p.participationType = participationType(p);
    }
  }
  function newMatchingFlow(type = JOB_TYPES[0]) {
    return {
      version: 4,
      type,
      round: 1,
      stage: "setup",
      ids: [],
      jobIds: [],
      candidates: [],
      exclusions: [],
      appliedExclusions: [],
      exclusionsPending: false,
      planConfirmed: false,
      deadline: "",
      fingerprint: "",
      proposalIds: [],
    };
  }
  function matchingType() {
    return matchingFlow().type;
  }
  function matchingJobs() {
    return selectedJobs().filter((j) => j.type === matchingType());
  }
  function matchingProfiles() {
    return visibleProfiles().filter(
      (p) => participationType(p) === matchingType(),
    );
  }
  function switchMatchingType(type, draft = state.drafts["ORG-07"] || {}) {
    if (!JOB_TYPES.includes(type) || type === matchingType()) return;
    state.matchingByType ||= {};
    state.matchingByType[matchingType()] = clone({
      flow: matchingFlow(),
      results: state.matchResults,
      selection: state.matchSelection,
      draft,
    });
    const next = state.matchingByType[type];
    state.matchingFlow = next ? clone(next.flow) : newMatchingFlow(type);
    state.matchResults = next ? clone(next.results) : [];
    state.matchSelection = next ? clone(next.selection) : [];
    state.drafts["ORG-07"] = next ? clone(next.draft) : {};
    state.drafts["ORG-08"] = {};
    state.match = state.matchingFlow.stage === "setup" ? "setup" : "result";
    delete state.selectedMatchJob;
  }
  function matchingRequiredProfile(p) {
    // Optional answers and their review metadata are outside the matching input.
    return {
      ...p,
      values: Object.fromEntries(
        PROFILE_FIELDS.filter((f) => fieldRequired(f, p)).map((f) => [
          f.key,
          p.values[f.key],
        ]),
      ),
    };
  }
  function matchingProfileComplete(p) {
    return !!p && profileProgress(matchingRequiredProfile(p)).complete;
  }
  function matchingProfileExclusion(p, includeWithdrawal = true) {
    if (!p) return "시니어 정보 없음";
    if (includeWithdrawal && matchingParticipationWithdrawn(p))
      return "참여 의사 철회";
    if (!matchingProfileComplete(p)) return "필수정보 미완성";
    if (!participationType(p)) return "참여 가능 유형 미지정";
    if (p.agency.eligibility !== "충족" || p.agency.selection !== "선발")
      return "참여 자격·선발 조건 미충족";
    if (p.agency.matchPaused) return "배정 보류";
    return "";
  }
  function matchingSeniorSelectable(p) {
    return (
      !matchingProfileExclusion(p) &&
      participationType(p) === matchingType() &&
      !activeProposal(p.id)
    );
  }
  function matchingPlanConfirmed() {
    return matchingFlow().planConfirmed === true && !matchingIsStale();
  }
  function confirmMatchingPlan() {
    const f = matchingFlow();
    if (f.stage !== "result")
      return "가배정 결과에서 전체 배치안을 확인해 주세요.";
    const error = matchingReady();
    if (error) return error;
    f.planConfirmed = true;
    return "";
  }
  function matchingSetupSelection(d = state.drafts["ORG-07"] || {}) {
    const profiles = matchingProfiles(),
      eligible = profiles.filter(matchingSeniorSelectable);
    const ids = eligible
      .filter((p) =>
        Object.hasOwn(d, "match-senior-" + p.id)
          ? !!d["match-senior-" + p.id]
          : !state.matchSelection.length || state.matchSelection.includes(p.id),
      )
      .map((p) => p.id);
    const jobs = matchingJobs().filter((j) =>
      Object.hasOwn(d, "match-job-" + j.id) ? !!d["match-job-" + j.id] : true,
    );
    return {
      profiles,
      eligible,
      ids,
      jobs,
      capacity: jobs.reduce((n, j) => n + remaining(j), 0),
    };
  }
  function captureMatchingSetup(d) {
    delete d["match-pick-filter"];
    // Store the full selection before collecting the currently visible page.
    const selection = matchingSetupSelection(d),
      ids = new Set(selection.ids);
    for (const p of selection.eligible)
      if (!Object.hasOwn(d, "match-senior-" + p.id))
        d["match-senior-" + p.id] = ids.has(p.id);
    for (const j of matchingJobs())
      if (!Object.hasOwn(d, "match-job-" + j.id)) d["match-job-" + j.id] = true;
    return d;
  }
  function matchingSetupPage(d = state.drafts["ORG-07"] || {}) {
    const selection = matchingSetupSelection(d),
      query = (d["match-pick-query"] || "").trim().toLocaleLowerCase();
    const rows = selection.profiles.filter(
      (p) =>
        !query ||
        [p.id, p.values.name].some((value) =>
          value.toLocaleLowerCase().includes(query),
        ),
    );
    return { ...matchPage(rows, d["match-pick-page"]), selection, query };
  }
  function matchingSetupJobsPage(d = state.drafts["ORG-07"] || {}) {
    const available = matchingJobs(),
      query = (d["match-work-query"] || "").trim().toLocaleLowerCase();
    const rows = available.filter(
      (j) =>
        !query ||
        [j.id, j.title].some((value) =>
          value.toLocaleLowerCase().includes(query),
        ),
    );
    return { ...matchPage(rows, d["match-work-page"]), available };
  }
  function matchingSetupScreen() {
    const d = state.drafts["ORG-07"] || {},
      page = matchingSetupPage(d),
      selection = page.selection,
      ids = new Set(selection.ids);
    const availableCapacity = matchingJobs().reduce(
      (sum, job) => sum + remaining(job),
      0,
    );
    const stats = matchStats([
      ["선택 가능 시니어", selection.eligible.length + "명"],
      ["선택 가능 일자리 정원", availableCapacity + "명"],
    ]);
    const people = page.items
      .map((p) =>
        matchingSeniorSelectable(p)
          ? check(
              esc(p.values.name) +
                " <small>" +
                esc(p.id) +
                " · 선발 " +
                (selectionScore(p) ?? "미등록") +
                "점</small>",
              "match-senior-" + p.id,
              ids.has(p.id),
            )
          : row(
              esc(p.values.name),
              badge(
                activeProposal(p.id)
                  ? assignmentStatus(p.id)
                  : matchingProfileExclusion(p),
              ),
            ),
      )
      .join("");
    const filters =
      '<div class="match-detail-filters">' +
      field(
        "이름·인력 번호 검색",
        "match-pick-query",
        d["match-pick-query"] || "",
        "search",
      ) +
      actions(
        action("조회", "filterMatchSetup"),
        action("검색 초기화", "resetMatchSetupFilters"),
      ) +
      "</div>";
    const selectAll = `<button type="button" class="button" data-action="selectAllMatchSeniors"${selection.eligible.length ? "" : " disabled"}>전체선택</button>`;
    const clearAll = `<button type="button" class="button" data-action="clearAllMatchSeniors"${ids.size ? "" : " disabled"}>전체해제</button>`;
    const peopleBox =
      '<section class="box" id="match-setup-people" tabindex="-1"><h3>대상 시니어</h3>' +
      filters +
      '<div class="match-pick-list">' +
      (people || notice("조건에 맞는 인력이 없습니다.")) +
      "</div>" +
      matchPager(page, "matchSetupPage") +
      actions(
        selectAll,
        clearAll,
        '<span class="pill match-selection-count" role="status">' +
          ids.size +
          "명 선택됨</span>",
      ) +
      '<p class="muted match-pick-help">전체선택·전체해제: 검색과 관계없이 전체 ' +
      selection.eligible.length +
      "명</p></section>";
    const jobPage = matchingSetupJobsPage(d),
      jobIds = new Set(selection.jobs.map((j) => j.id));
    const jobFilters =
      '<div class="match-detail-filters">' +
      field(
        "일자리명·번호 검색",
        "match-work-query",
        d["match-work-query"] || "",
        "search",
      ) +
      actions(
        action("조회", "filterMatchSetupJobs"),
        action("검색 초기화", "resetMatchSetupJobFilters"),
      ) +
      "</div>";
    const jobRows = jobPage.items
      .map((j) =>
        check(
          esc(j.title) +
            " <small>" +
            esc(j.id) +
            " · 잔여 정원 " +
            remaining(j) +
            "명</small>",
          "match-job-" + j.id,
          jobIds.has(j.id),
        ),
      )
      .join("");
    const selectJobs = `<button type="button" class="button" data-action="selectAllMatchJobs"${jobPage.available.length ? "" : " disabled"}>전체선택</button>`;
    const clearJobs = `<button type="button" class="button" data-action="clearAllMatchJobs"${jobIds.size ? "" : " disabled"}>전체해제</button>`;
    const jobsBox =
      '<section class="box" id="match-setup-jobs" tabindex="-1"><h3>잔여 정원이 있는 일자리</h3>' +
      jobFilters +
      '<div class="match-pick-list">' +
      (jobRows ||
        notice(
          jobPage.available.length
            ? "조건에 맞는 일자리가 없습니다."
            : "잔여 정원이 없습니다.",
        )) +
      "</div>" +
      matchPager(jobPage, "matchSetupJobPage", "곳") +
      actions(
        selectJobs,
        clearJobs,
        '<span class="pill match-selection-count" role="status">' +
          jobIds.size +
          "개 선택됨</span>",
      ) +
      '<p class="muted match-pick-help">전체선택·전체해제: 검색과 관계없이 전체 ' +
      jobPage.available.length +
      "곳</p></section>";
    return (
      stats +
      '<div class="match-setup-grid">' +
      peopleBox +
      jobsBox +
      "</div>" +
      actions(
        action("필수조건 검사", "runMatch", "primary"),
        go("선발 정보 관리", "ORG-02"),
      )
    );
  }
  const MATCH_REASON_GROUPS = [
    { id: "excluded", label: "제외" },
    { id: "capacity", label: "정원·우선순위" },
    { id: "conditions", label: "배치조건 불일치" },
    { id: "protected", label: "기존 배정 유지" },
    { id: "selection", label: "선발정보 확인 필요" },
    { id: "no-candidates", label: "후보 일자리 없음" },
  ];
  function matchingOverview() {
    const f = matchingFlow(),
      options = new Map(),
      pairCounts = { FEASIBLE: 0, INFEASIBLE: 0 };
    for (const c of f.candidates) {
      if (!options.has(c.seniorId)) options.set(c.seniorId, []);
      options.get(c.seniorId).push(c);
      pairCounts[c.status]++;
    }
    const groups = MATCH_REASON_GROUPS.map((g) => ({ ...g, count: 0 })),
      reasonBySenior = new Map(),
      exclusionReasonsBySenior = new Map(),
      jobCounts = new Map();
    let assigned = 0;
    for (const r of state.matchResults) {
      if (r.jobId) {
        assigned++;
        jobCounts.set(r.jobId, (jobCounts.get(r.jobId) || 0) + 1);
        continue;
      }
      const p = state.profiles[r.seniorId],
        candidates = options.get(r.seniorId) || [];
      // Use the calculated snapshot so pending exclusions and restorations do not
      // relabel the previous allocation before an explicit recalculation.
      const exclusions = candidates.flatMap((c) =>
        (c.conditions || [])
          .filter(
            (condition) =>
              condition.label === "기관 배치 제외" &&
              condition.status === "INFEASIBLE",
          )
          .map((condition) => ({ jobId: c.jobId, reason: condition.detail })),
      );
      const reason =
        r.reasonCode === "NO_LONGER_WILLING"
          ? "conditions"
          : activeProposal(r.seniorId)
            ? "protected"
            : !p || selectionScore(p) === null
              ? "selection"
              : exclusions.length
                ? "excluded"
                : candidates.some((c) => c.status === "FEASIBLE")
                  ? "capacity"
                  : candidates.length
                    ? "conditions"
                    : "no-candidates";
      if (reason === "excluded")
        exclusionReasonsBySenior.set(r.seniorId, exclusions);
      reasonBySenior.set(r.seniorId, reason);
      groups.find((g) => g.id === reason).count++;
    }
    const jobs = f.jobIds
      .map((id) => state.jobs.find((j) => j.id === id))
      .filter(Boolean)
      .map((job) => ({
        job,
        assigned: jobCounts.get(job.id) || 0,
        available: Math.max(0, remaining(job)),
      }));
    return {
      total: state.matchResults.length,
      assigned,
      unassigned: state.matchResults.length - assigned,
      groups,
      reasonBySenior,
      exclusionReasonsBySenior,
      jobs,
      pairCounts,
      spare: jobs.reduce(
        (n, j) => n + Math.max(0, j.available - j.assigned),
        0,
      ),
    };
  }
  const ORG_LIST_PAGE_SIZE = 10;
  function matchPage(items, value, size = ORG_LIST_PAGE_SIZE) {
    const pages = Math.max(1, Math.ceil(items.length / size)),
      page = Math.min(pages, Math.max(1, Math.floor(Number(value) || 1)));
    return {
      items: items.slice((page - 1) * size, page * size),
      page,
      pages,
      total: items.length,
      start: items.length ? (page - 1) * size + 1 : 0,
      end: Math.min(page * size, items.length),
    };
  }
  function matchPager(
    page,
    actionName,
    unit = "명",
    label = unit === "명"
      ? "대상 명단"
      : unit === "곳"
        ? "일자리 현황"
        : "후보 조합",
  ) {
    return `<nav class="match-pagination" aria-label="${esc(label)} 페이지"><span role="status">${page.total}${unit} 중 ${page.start}–${page.end}${unit}</span><div><button type="button" class="button" data-action="${actionName}:${page.page - 1}"${page.page === 1 ? " disabled" : ""}>이전</button><span>${page.page} / ${page.pages} 페이지</span><button type="button" class="button" data-action="${actionName}:${page.page + 1}"${page.page === page.pages ? " disabled" : ""}>다음</button></div></nav>`;
  }
  function matchSelect(label, name, options, value) {
    return `<label class="field">${label}<select name="${name}">${options.map(([id, text]) => `<option value="${esc(id)}"${id === value ? " selected" : ""}>${esc(text)}</option>`).join("")}</select></label>`;
  }
  const MATCH_PEOPLE_LABELS = {
    feasible: "배치 가능 인원",
    infeasible: "배치 불가 인원",
  };
  function matchingPeopleGroups() {
    const f = matchingFlow(),
      bySenior = new Map(),
      jobs = new Set(f.jobIds);
    for (const c of f.candidates) {
      if (!jobs.has(c.jobId)) continue;
      if (!bySenior.has(c.seniorId)) bySenior.set(c.seniorId, new Map());
      bySenior.get(c.seniorId).set(c.jobId, c);
    }
    const groups = { feasible: [], infeasible: [] };
    for (const seniorId of new Set(f.ids)) {
      const candidates = [...(bySenior.get(seniorId)?.values() || [])],
        feasible = candidates.filter((c) => c.status === "FEASIBLE");
      if (feasible.length)
        groups.feasible.push({ seniorId, candidates: feasible, reasons: [] });
      else
        groups.infeasible.push({
          seniorId,
          candidates,
          reasons: [...new Set(candidates.flatMap((c) => c.blocked || []))],
        });
    }
    return groups;
  }
  function matchingPeoplePage(
    kind,
    d = state.drafts["ORG-07"] || {},
    groups = matchingPeopleGroups(),
  ) {
    const prefix = "match-people-" + kind + "-",
      query = (d[prefix + "query"] || "").trim().toLocaleLowerCase(),
      all = groups[kind] || [];
    const rows = all.filter(
      (r) =>
        !query ||
        [r.seniorId, state.profiles[r.seniorId]?.values.name].some((value) =>
          String(value || "")
            .toLocaleLowerCase()
            .includes(query),
        ),
    );
    return { ...matchPage(rows, d[prefix + "page"]), allCount: all.length };
  }
  function matchingPeopleList(kind, groups) {
    const d = state.drafts["ORG-07"] || {},
      prefix = "match-people-" + kind + "-",
      page = matchingPeoplePage(kind, d, groups),
      possible = kind === "feasible";
    const expanded = new Set(
      Array.isArray(d[prefix + "open"]) ? d[prefix + "open"] : [],
    );
    const rows = page.items
      .map((person) => {
        const id = person.seniorId,
          name = state.profiles[id]?.values.name || id,
          open = expanded.has(id),
          detailId = "match-person-" + kind + "-" + id;
        const reasons =
          person.reasons.slice(0, 2).join(" · ") +
          (person.reasons.length > 2
            ? " 외 " + (person.reasons.length - 2) + "개 사유"
            : "");
        const summary = possible
          ? person.candidates.length + "곳"
          : esc(reasons || "배치 가능한 일자리 없음");
        const toggle = `<button type="button" class="button match-person-toggle" id="match-person-toggle-${kind}-${esc(id)}" data-action="toggleMatchPerson:${kind}:${esc(encodeURIComponent(id))}" aria-expanded="${open}" aria-controls="${esc(detailId)}" aria-label="${esc(name)} ${possible ? "배치 가능한 일자리" : "일자리별 불가 사유"} ${open ? "접기" : "보기"}">${open ? "접기" : possible ? "일자리 보기" : "사유 상세"}</button>`;
        const candidates = matchPage(
          person.candidates,
          d[prefix + "jobs-page-" + id],
        );
        const detail = open
          ? table(
              possible
                ? ["배치 가능한 일자리", "적합도 (예시)", "상세"]
                : ["검토한 일자리", "배치 불가 사유", "상세"],
              candidates.items.map((c) => {
                const exclusion = matchingPairExclusion(id, c.jobId);
                return [
                  esc(matchJobName(c.jobId)) +
                    (exclusion
                      ? "<br>" +
                        badge("제외됨", "warn") +
                        "<br><small>" +
                        esc(matchingExclusionText(exclusion)) +
                        "</small>"
                      : ""),
                  possible
                    ? c.score == null
                      ? "미평가"
                      : c.score + " / 100"
                    : esc((c.blocked || []).join(" · ")),
                  action("조건·추천 상세", "candidate:" + id + ":" + c.jobId),
                ];
              }),
            ) +
            (candidates.pages > 1
              ? matchPager(
                  candidates,
                  "matchPersonJobsPage:" +
                    kind +
                    ":" +
                    esc(encodeURIComponent(id)),
                  "곳",
                  name + " 후보 일자리",
                )
              : "")
          : "";
        return `<tr class="match-person-row"><td><strong>${esc(name)}</strong><br><small>${esc(id)}</small></td><td>${summary}</td><td>${toggle}</td></tr><tr class="match-person-detail" id="${esc(detailId)}"${open ? "" : " hidden"}><td colspan="3">${detail}</td></tr>`;
      })
      .join("");
    const filters =
      '<div class="match-detail-filters">' +
      field(
        "이름·인력 번호 검색",
        prefix + "query",
        d[prefix + "query"] || "",
        "search",
      ) +
      actions(
        action("조회", "filterMatchPeople:" + kind),
        action("검색 초기화", "resetMatchPeople:" + kind),
      ) +
      "</div>";
    const list = rows
      ? '<div class="table-wrap"><table class="match-people-table" aria-label="' +
        MATCH_PEOPLE_LABELS[kind] +
        ' 명단"><thead><tr><th>시니어</th><th>' +
        (possible ? "배치 가능한 일자리" : "배치 불가 사유") +
        "</th><th>상세</th></tr></thead><tbody>" +
        rows +
        "</tbody></table></div>"
      : notice(
          page.allCount
            ? "검색 결과가 없습니다."
            : MATCH_PEOPLE_LABELS[kind] + "이 없습니다.",
        );
    return (
      '<section class="box match-roster" id="match-people-' +
      kind +
      '" tabindex="-1"><div class="match-section-head"><h3>' +
      MATCH_PEOPLE_LABELS[kind] +
      " 명단</h3>" +
      badge("전체 " + page.allCount + "명") +
      "</div>" +
      filters +
      list +
      matchPager(page, "matchPeoplePage:" + kind) +
      "</section>"
    );
  }
  function matchingDetailData(overview, d = state.drafts["ORG-07"] || {}) {
    const groups = [
      "assigned",
      "unassigned",
      ...overview.groups.map((g) => g.id),
    ];
    const group = groups.includes(d["match-group"])
        ? d["match-group"]
        : "assigned",
      job = group === "assigned" ? d["match-job-filter"] || "all" : "all",
      query = (d["match-query"] || "").trim().toLocaleLowerCase();
    const people = new Set(matchingFlow().ids);
    // Results contain at most one allocation per senior. Retired candidate-view
    // drafts must never expand this review back into the full candidate matrix.
    const rows = state.matchResults.filter((r) => {
      const p = state.profiles[r.seniorId];
      return (
        people.has(r.seniorId) &&
        (!query ||
          [p?.values.name, r.seniorId].some((v) =>
            String(v || "")
              .toLocaleLowerCase()
              .includes(query),
          )) &&
        (group === "assigned"
          ? !!r.jobId
          : group === "unassigned"
            ? !r.jobId
            : overview.reasonBySenior.get(r.seniorId) === group) &&
        (job === "all" || r.jobId === job)
      );
    });
    return {
      ...matchPage(rows, d["match-page"]),
      mode: "results",
      group,
      job,
      query,
    };
  }
  function matchingDetails(overview) {
    const d = state.drafts["ORG-07"] || {},
      page = matchingDetailData(overview, d),
      open = Object.hasOwn(d, "match-detail-open")
        ? d["match-detail-open"]
        : true,
      assigned = page.group === "assigned";
    const header =
      '<div class="match-section-head"><h3>' +
      (assigned ? "가배정 결과 명단" : "미배정 결과 명단") +
      "</h3>" +
      action(open ? "명단 접기" : "명단 펼치기", "toggleMatchDetails") +
      "</div>";
    if (!open)
      return (
        '<section class="box match-roster" id="match-roster" tabindex="-1">' +
        header +
        "</section>"
      );
    const groups = [
      ["unassigned", "전체 사유"],
      ...overview.groups.filter((g) => g.count).map((g) => [g.id, g.label]),
    ];
    const filters =
      '<div class="match-detail-filters">' +
      field(
        "이름·인력 번호 검색",
        "match-query",
        d["match-query"] || "",
        "search",
      ) +
      (assigned
        ? matchSelect(
            "가배정 일자리",
            "match-job-filter",
            [
              ["all", "전체 일자리"],
              ...overview.jobs.map((j) => [j.job.id, j.job.title]),
            ],
            page.job,
          )
        : matchSelect("미배정 사유", "match-group", groups, page.group)) +
      actions(
        action("조회", "filterMatchDetails", "primary"),
        action("필터 초기화", "resetMatchFilters"),
      ) +
      "</div>";
    const tabs = `<div class="match-view-tabs" role="group" aria-label="가배정 결과 구분">${[
      ["assigned", "가배정 결과", overview.assigned],
      ["unassigned", "미배정 결과", overview.unassigned],
    ]
      .map(
        ([id, label, count]) =>
          `<button type="button" class="button${(id === "assigned") === assigned ? " primary" : ""}" data-action="matchGroup:${id}" aria-pressed="${(id === "assigned") === assigned}">${label} ${count}명</button>`,
      )
      .join("")}</div>`;
    const rows = page.items.map((r) => {
      const p = state.profiles[r.seniorId],
        group = overview.groups.find(
          (g) => g.id === overview.reasonBySenior.get(r.seniorId),
        );
      const senior =
        esc(p?.values.name || r.seniorId) +
        "<br><small>" +
        esc(r.seniorId) +
        " · 선발 " +
        (selectionScore(p) ?? "미등록") +
        "점</small>";
      return assigned
        ? [
            senior,
            esc(matchJobName(r.jobId)),
            r.score === null ? "미평가" : r.score + " / 100",
            badge("가배정") +
              (matchingPairExclusionChange(r.seniorId, r.jobId) === "added"
                ? "<br>" + badge("제외 예정", "warn")
                : ""),
            action("가배정 상세", "candidate:" + r.seniorId + ":" + r.jobId),
          ]
        : [
            senior,
            badge(group?.label || "미배정", "warn"),
            esc(matchingResultReason(r, overview)),
            action("시니어 정보", "senior:" + r.seniorId),
          ];
    });
    return (
      '<section class="box match-roster" id="match-roster" tabindex="-1">' +
      header +
      tabs +
      filters +
      (rows.length
        ? table(
            assigned
              ? [
                  "시니어 / 선발 점수",
                  "가배정 일자리",
                  "적합도 (예시)",
                  "배정 상태",
                  "상세",
                ]
              : ["시니어 / 선발 점수", "미배정 구분", "미배정 사유", "상세"],
            rows,
          )
        : notice("조건에 맞는 대상이 없습니다. 검색어나 필터를 바꿔 주세요.")) +
      matchPager(page, "matchPage", "명") +
      "</section>"
    );
  }
  function matchingBatchSummary(overview) {
    const o = overview,
      rate = o.total ? Math.round((o.assigned / o.total) * 100) : 0;
    const stats =
      '<div class="match-batch-stats">' +
      matchStats([
        ["매칭 대상", o.total + "명"],
        ["가배정", o.assigned + "명"],
        ["미배정", o.unassigned + "명"],
        ["남은 배정 가능 인원", o.spare + "명"],
      ]) +
      "</div>";
    const progress = `<div class="match-distribution"><div><strong>전체 배정률 ${rate}%</strong><span>가배정 ${o.assigned}명 · 미배정 ${o.unassigned}명</span></div><div class="match-distribution-bar" role="img" aria-label="전체 ${o.total}명 중 가배정 ${o.assigned}명, 미배정 ${o.unassigned}명"><span style="width:${rate}%"></span></div></div>`;
    const groups = o.groups
      .filter((g) => g.count)
      .map(
        (g) =>
          `<article class="match-reason-card"><div><h4>${g.label}</h4><strong>${g.count}<small>명</small></strong></div><button type="button" class="button" data-action="matchGroup:${g.id}" aria-label="${g.label} ${g.count}명 명단 보기">해당 명단 보기</button></article>`,
      )
      .join("");
    const exclusionCount = matchingAppliedExclusions().length;
    const reasons =
      '<section class="box match-outcomes" id="match-outcomes"><div class="match-section-head"><h3>미배정·제외 현황</h3><div class="match-outcomes-counts">' +
      badge("미배정 " + o.unassigned + "명", o.unassigned ? "warn" : "") +
      (exclusionCount ? badge("제외 조합 " + exclusionCount + "건") : "") +
      "</div></div>" +
      (groups
        ? '<h4 class="match-outcomes-label">미배정 사유별 현황</h4><div class="match-reason-grid">' +
          groups +
          "</div>"
        : '<p class="muted">미배정 인원이 없습니다.</p>') +
      matchingExclusions() +
      "</section>";
    const jobs = matchPage(
      o.jobs,
      (state.drafts["ORG-07"] || {})["match-job-page"],
    );
    const jobSummary =
      '<section class="box" id="match-jobs" tabindex="-1"><div class="match-section-head"><div><h3>일자리별 배정 현황</h3></div>' +
      badge(o.jobs.length + "곳") +
      "</div>" +
      table(
        ["일자리", "가배정 / 배정 가능", "남은 인원", "명단"],
        jobs.items.map((j) => [
          esc(j.job.title),
          `<div class="match-job-fill"><strong>${j.assigned} / ${j.available}명</strong><progress max="${Math.max(1, j.available)}" value="${j.assigned}" aria-label="${esc(j.job.title)} 배정 현황"></progress></div>`,
          Math.max(0, j.available - j.assigned) + "명",
          action("배정 명단", "matchJob:" + j.job.id),
        ]),
      ) +
      (jobs.pages > 1 ? matchPager(jobs, "matchJobPage", "곳") : "") +
      "</section>";
    return stats + progress + jobSummary + reasons;
  }
  function agencyListPage(d = state.drafts["ORG-02"] || {}) {
    const list = visibleProfiles().filter(
      (p) =>
        (p.values.name + " " + p.values.tasks).includes(
          d["senior-query"] || "",
        ) &&
        (!d["participation-type"] ||
          d["participation-type"] === "전체" ||
          (d["participation-type"] === "-"
            ? participationTypeLabel(p) === "-"
            : participationType(p) === d["participation-type"])) &&
        (!d.selection ||
          d.selection === "전체" ||
          p.agency.selection === d.selection) &&
        (!d.assignmentStatus ||
          d.assignmentStatus === "전체" ||
          assignmentStatus(p.id) === d.assignmentStatus) &&
        (!d.profileStatus ||
          d.profileStatus === "전체" ||
          (d.profileStatus === "작성 완료"
            ? profileRegistrationComplete(p)
            : !profileRegistrationComplete(p))),
    );
    return matchPage(state.scenario === "empty" ? [] : list, d["senior-page"]);
  }
  function agencyDocumentsPage(d = state.drafts["ORG-03"] || {}) {
    return matchPage(currentProfile().documents, d["document-page"]);
  }
  function jobTypeLabel(job) {
    return JOB_TYPES.includes(job.type) ? job.type : "미지정";
  }
  function agencyJobsPage(d = state.drafts["ORG-04"] || {}) {
    const capacityFilter = d["org-job-remaining"] || "전체";
    const jobs = state.jobs.filter(
      (j) =>
        (j.title + j.tasks).includes(d["org-job-query"] || "") &&
        (!d["org-job-type"] ||
          d["org-job-type"] === "전체" ||
          j.type === d["org-job-type"]) &&
        (capacityFilter === "전체" ||
          (capacityFilter === "있음" ? remaining(j) > 0 : remaining(j) <= 0)),
    );
    return matchPage(state.scenario === "empty" ? [] : jobs, d["org-job-page"]);
  }
  function inquiryLabel(q) {
    return q.kind === "support"
      ? "지원사업 문의"
      : q.talentId
        ? "고용 문의"
        : "일반 문의";
  }
  function agencyInquiryPage() {
    return matchPage(
      filteredInquiries(),
      state.drafts["ORG-09"]?.["inquiry-page"],
    );
  }
  const elementById = (id) =>
    root ? [...root.querySelectorAll("[id]")].find((el) => el.id === id) : null;
  const ENTRY = options.audience === "business" ? "business" : "org";
  let business;
  let profilePreview = false;
  let state,
    current = "ORG-01",
    message = "",
    storageFailed = false;
  let toastTimeout;
  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const go = (text, id, style = "") =>
    `<button type="button" class="button ${style}" data-go="${id}">${text}</button>`;
  const action = (text, name, style = "") =>
    `<button type="button" class="button ${style}" data-action="${name}">${text}</button>`;
  const box = (html, style = "") =>
    `<section class="box ${style}">${html}</section>`;
  const badge = (text, style = "") =>
    `<span class="pill ${style}">${esc(text)}</span>`;
  const notice = (text, style = "") =>
    `<div class="notice ${style}">${text}</div>`;
  const actions = (...items) => `<div class="actions">${items.join("")}</div>`;
  const field = (label, name, value = "", type = "text") =>
    `<label class="field">${label}<input type="${type}" name="${name}" value="${esc(value)}" ${type === "tel" ? 'inputmode="tel"' : ""}></label>`;
  const area = (label, name, value = "") =>
    `<label class="field">${label}<textarea name="${name}">${esc(value)}</textarea></label>`;
  const select = (label, name, choices, value) =>
    `<label class="field">${label}<select name="${name}">${choices.map((x) => `<option${x === value ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>`;
  const check = (label, name, on = false) =>
    `<label class="check"><input type="checkbox" name="${name}"${on ? " checked" : ""}><span>${label}</span></label>`;
  const row = (a, b) => `<div class="row"><div>${a}</div><div>${b}</div></div>`;
  const table = (heads, rows) =>
    `<div class="table-wrap"><table><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const tabs = (name, values, selected) =>
    `<div class="filters" role="tablist" aria-label="상세 정보" style="margin:18px 0">${values.map((x) => `<button type="button" role="tab" aria-selected="${x === selected}" class="button ${x === selected ? "active" : ""}" data-tab="${name}" data-value="${x}">${x}</button>`).join("")}</div>`;
  const intro = (title, sub = "") =>
    `<h2 tabindex="-1">${title}</h2>${sub ? `<p class="muted">${sub}</p>` : ""}`;
  const desktopChrome = () => "";
  const entryAllows = (id) =>
    id.startsWith(ENTRY === "business" ? "BUS-" : "ORG-");
  function newConversation(values = {}) {
    return {
      phase: "intro",
      question: 0,
      reviewIndex: 0,
      answers: Object.fromEntries(
        CONVERSATION_KEYS.map((key) => [key, values[key] || ""]),
      ),
      summary: null,
      editing: null,
      confirmed: false,
      voice: null,
      exampleKeys: [],
    };
  }
  const authSession = (role) =>
    (state.authSessions[role] ||= {
      verified: false,
      phone: "",
      sentAt: 0,
      failures: 0,
    });
  const desktopSignedIn = (role) => !!authSession(role).signedIn;
  const nav = [
    ["ORG-01", "대시보드"],
    ["ORG-02", "시니어 인력풀"],
    ["ORG-04", "일자리풀"],
    ["ORG-07", "적합성 매칭"],
    ["ORG-09", "민간 수요처 문의"],
  ];
  const titles = {
    ...BUSINESS_TITLES,
    "ORG-01": "대시보드",
    "ORG-02": "시니어 목록",
    "ORG-03": "시니어 상세",
    "ORG-04": "일자리 목록",
    "ORG-05": "일자리 등록·수정",
    "ORG-06": "일자리 상세",
    "ORG-07": "일괄 최적 매칭·결과",
    "ORG-08": "추천 상세",
    "ORG-09": "민간 수요처 문의 관리",
    "ORG-LOGIN": "중개기관 로그인",
    "ORG-JOIN": "중개기관 회원가입",
    "ORG-TERMS": "중개기관 약관 동의",
    "ORG-SETTINGS": "기관 계정·동의 설정",
  };
  function save() {
    try {
      if (options.storageUnavailable) throw new Error("Storage unavailable");
      syncMockParticipationTypes(state);
      migrateWorkflowState(state);
      options.storage?.setItem(ORG_STORAGE_KEY, serializedState(state));
      storageFailed = false;
      return true;
    } catch {
      storageFailed = true;
      toast(
        "브라우저에 저장하지 못했습니다. 저장 공간을 확인하고 새로고침 전에 내용을 보관해 주세요.",
      );
      return false;
    }
  }
  function toast(text) {
    message = text;
    options.onMessage?.(text);
    if (!root) return;
    let el = root.querySelector(".toast");
    if (!el) {
      el = root.ownerDocument.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "status");
      root.append(el);
    }
    el.textContent = text;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => el.remove(), 6500);
  }
  const authError = (text) => {
    const el = root?.querySelector("#auth-error");
    if (el) el.textContent = text;
    else toast(text);
  };
  function resolvePath(path) {
    if (business) return business.resolvePath(path);
    const clean = path.split("?")[0].replace(/\/$/, "") || "/org";
    if (clean === "/org/dashboard") return "ORG-01";
    for (const [id, url] of Object.entries(ORG_ROUTES))
      if (url === clean) {
        if (id === "ORG-05") {
          state.editJob = null;
          state.drafts["ORG-05"] = clone(state.jobDrafts?.new || {});
        }
        return id;
      }
    const person = clean.match(/^\/org\/talents\/([^/]+)$/);
    if (person) {
      const id = decodeURIComponent(person[1]);
      profilePreview = id === "demo-incomplete";
      state.orgTab = "업무 프로필";
      if (profilePreview) {
        state.selectedSenior = "S-101";
        state.drafts["ORG-03"] = {};
        return "ORG-03";
      }
      if (state.selectedSenior !== id) state.drafts["ORG-03"] = {};
      state.selectedSenior = id;
      return "ORG-03";
    }
    const job = clean.match(/^\/org\/jobs\/([^/]+)(\/edit)?$/);
    if (job) {
      state.selectedJob = decodeURIComponent(job[1]);
      if (job[2]) {
        state.editJob = state.selectedJob;
        state.drafts["ORG-05"] = clone(state.jobDrafts?.[state.editJob] || {});
        return "ORG-05";
      }
      return "ORG-06";
    }
    const candidate = clean.match(/^\/org\/matching\/([^/]+)(?:\/([^/]+))?$/);
    if (candidate) {
      state.selectedSenior = decodeURIComponent(candidate[1]);
      state.selectedMatchJob = candidate[2]
        ? decodeURIComponent(candidate[2])
        : null;
      return "ORG-08";
    }
    return null;
  }
  function targetPath(id) {
    if (business) return business.targetPath(id);
    if (id === "ORG-03" && profilePreview)
      return "/org/talents/demo-incomplete";
    if (id === "ORG-03")
      return "/org/talents/" + encodeURIComponent(state.selectedSenior);
    if (id === "ORG-06")
      return "/org/jobs/" + encodeURIComponent(state.selectedJob);
    if (id === "ORG-05" && state.editJob)
      return "/org/jobs/" + encodeURIComponent(state.editJob) + "/edit";
    if (id === "ORG-08")
      return (
        "/org/matching/" +
        encodeURIComponent(state.selectedSenior) +
        (state.selectedMatchJob
          ? "/" + encodeURIComponent(state.selectedMatchJob)
          : "")
      );
    return ORG_ROUTES[id] || "/org";
  }
  function guardScreen(id) {
    if (business) return business.guard(id);
    if (
      (root || options.enforceAuth) &&
      /^ORG-(?:0[1-9]|SETTINGS)$/.test(id) &&
      !authSession("org").signedIn
    )
      return "ORG-LOGIN";
    return id;
  }
  function navigate(id, skipCollect = false) {
    if (!entryAllows(id)) return;
    id = guardScreen(id);
    if (!skipCollect) collect();
    enterOrgScreen(id, current);
    current = id;
    state.scenario = "normal";
    save();
    const path = targetPath(id);
    render();
    options.onNavigate?.(path);
    root?.querySelector(".screen-body")?.scrollTo(0, 0);
  }
  function collect() {
    const d = state.drafts[current] || {},
      multi = new Set(),
      radios = new Set();
    if (current === "ORG-07" && matchingFlow().stage === "setup")
      captureMatchingSetup(d);
    root?.querySelectorAll(".screen [name]").forEach((el) => {
      if (el.type === "file") return;
      if (el.type === "radio") {
        if (!radios.has(el.name)) {
          d[el.name] = "";
          radios.add(el.name);
        }
        if (el.checked) d[el.name] = el.value;
      } else if (el.hasAttribute("data-multi")) {
        if (!multi.has(el.name)) {
          d[el.name] = [];
          multi.add(el.name);
        }
        if (el.checked) d[el.name].push(el.value);
      } else d[el.name] = el.type === "checkbox" ? el.checked : el.value;
    });
    state.drafts[current] = d;
    if (current === "ORG-05") {
      state.jobDrafts ||= {};
      state.jobDrafts[state.editJob || "new"] = clone(d);
    }
    return d;
  }
  function restoreDrafts() {
    const d = state.drafts[current] || {};
    root?.querySelectorAll(".screen [name]").forEach((el) => {
      if (!(el.name in d)) return;
      if (el.hasAttribute("data-multi"))
        el.checked = Array.isArray(d[el.name]) && d[el.name].includes(el.value);
      else if (el.type === "checkbox") el.checked = !!d[el.name];
      else el.value = d[el.name];
    });
  }

  /* Agency UI and local demonstration rules adapted from the supplied JOB담 wireframe, 2026-11-22.
   * Kept as a scoped DOM island to preserve its exact markup and matching rules.
   * No remote scripts, iframe, real authentication, or backend writes. */

  // prd-schema
  const PRD_PROFILE_SCHEMA = [
    {
      field: "신청자 식별번호",
      required: true,
      initial: true,
      input: "자동 처리",
      source: "시스템",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "성명",
      required: true,
      initial: true,
      input: "직접 입력",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "생년월일",
      required: true,
      initial: false,
      input: "선택형",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "주민등록번호",
      required: false,
      initial: false,
      input: "기관 확인",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "연락처",
      required: true,
      initial: true,
      input: "직접 입력",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "주소",
      required: true,
      initial: false,
      input: "직접 입력",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "비상연락처",
      required: false,
      initial: false,
      input: "직접 입력",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "최종학력",
      required: false,
      initial: false,
      input: "선택형",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "세대구성",
      required: false,
      initial: false,
      input: "선택형",
      source: "신청서",
      section: "3.1.1.2. 가구·신청정보",
    },
    {
      field: "참여 희망 사업유형",
      required: true,
      initial: false,
      input: "선택형",
      source: "신청서",
      section: "3.1.1.2. 가구·신청정보",
    },
    {
      field: "이전 노인일자리 참여 이력",
      required: false,
      initial: false,
      input: "선택형 + 직접 입력",
      source: "평가기준",
      section: "3.1.1.2. 가구·신청정보",
    },
    {
      field: "현재 신청 상태",
      required: true,
      initial: false,
      input: "기관 확인",
      source: "시스템",
      section: "3.1.1.2. 가구·신청정보",
    },
    {
      field: "근무지역",
      required: true,
      initial: true,
      input: "선택형",
      source: "시스템",
      section: "3.1.1.3. 근무 가능조건",
    },
    {
      field: "근무일정",
      required: true,
      initial: true,
      input: "선택형",
      source: "시스템",
      section: "3.1.1.3. 근무 가능조건",
    },
    {
      field: "통근 가능조건",
      required: true,
      initial: false,
      input: "선택형 + 직접 입력",
      source: "시스템",
      section: "3.1.1.3. 근무 가능조건",
    },
    {
      field: "보행·이동",
      required: true,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.2.1. 신체활동·작업 자세",
    },
    {
      field: "작업 자세",
      required: true,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.2.1. 신체활동·작업 자세",
    },
    {
      field: "물품 운반",
      required: true,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.2.1. 신체활동·작업 자세",
    },
    {
      field: "손 작업",
      required: true,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.2.2. 감각·도구 사용",
    },
    {
      field: "시각적 확인",
      required: true,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.2.2. 감각·도구 사용",
    },
    {
      field: "의사소통·대인응대",
      required: true,
      initial: false,
      input: "선택형 + 대화형 인터뷰",
      source: "시스템",
      section: "3.1.2.3. 의사소통·대인관계",
    },
    {
      field: "협업",
      required: true,
      initial: false,
      input: "선택형 + 대화형 인터뷰",
      source: "시스템",
      section: "3.1.2.3. 의사소통·대인관계",
    },
    {
      field: "사무역량",
      required: true,
      initial: false,
      input: "선택형",
      source: "신청서",
      section: "3.1.2.4. 인지·디지털 업무",
    },
    {
      field: "정보 확인·기록",
      required: true,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.2.4. 인지·디지털 업무",
    },
    {
      field: "디지털·도구 활용",
      required: true,
      initial: false,
      input: "선택형 + 직접 입력",
      source: "시스템",
      section: "3.1.2.4. 인지·디지털 업무",
    },
    {
      field: "작업환경·조정조건",
      required: true,
      initial: false,
      input: "선택형 + 직접 입력",
      source: "시스템",
      section: "3.1.2.5. 작업환경·지원조건",
    },
    {
      field: "선호·기피 작업",
      required: true,
      initial: true,
      input: "대화형 인터뷰 + 선택형",
      source: "시스템",
      section: "3.1.3.1. 직무 선호",
    },
    {
      field: "관심 일자리",
      required: false,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.3.1. 직무 선호",
    },
    {
      field: "근무환경 선호",
      required: false,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.3.2. 근무환경 선호",
    },
    {
      field: "구직 동기",
      required: false,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.3.3. 구직 동기",
    },
    {
      field: "중요 근무조건",
      required: false,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.3.3. 구직 동기",
    },
    {
      field: "장기 근로 의향",
      required: false,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.3.3. 구직 동기",
    },
    {
      field: "새로운 업무 학습 의향",
      required: false,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.3.3. 구직 동기",
    },
    {
      field: "직장명·기관명",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.1. 공식 경력",
    },
    {
      field: "직무·직책",
      required: false,
      initial: true,
      input: "대화형 인터뷰",
      source: "신청서",
      section: "3.1.4.1. 공식 경력",
    },
    {
      field: "근무기간",
      required: false,
      initial: false,
      input: "선택형",
      source: "신청서",
      section: "3.1.4.1. 공식 경력",
    },
    {
      field: "담당업무",
      required: true,
      initial: true,
      input: "대화형 인터뷰",
      source: "신청서",
      section: "3.1.4.1. 공식 경력",
    },
    {
      field: "생활·비공식 경험",
      required: false,
      initial: true,
      input: "선택형 + 대화형 인터뷰",
      source: "시스템",
      section: "3.1.4.2. 생활·비공식 경험",
    },
    {
      field: "교육과정명",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "교육기간",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "교육기관",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "자격증·면허명",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "취득기관",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "취득연도",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "교육·자격",
      required: false,
      initial: false,
      input: "자동 처리 + 확인·수정",
      source: "시스템",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "수행 경험·역량",
      required: true,
      initial: true,
      input: "자동 처리 + 확인·수정",
      source: "시스템",
      section: "3.1.4.4. 구조화된 역량",
    },
    {
      field: "사업별 참여 자격",
      required: true,
      initial: false,
      input: "기관 확인",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "공적연금·수급 상태",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "소득인정액 관련 정보",
      required: false,
      initial: false,
      input: "기관 확인",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "세대구성 확인",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "신청서·평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "건강보험 자격 관련 정보",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "신청서·행정정보",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "장기요양 관련 정보",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "행정정보",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "장애 관련 정보",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "취업지원대상자 여부",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "폐지수집 노인 여부",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "신규참여 여부",
      required: false,
      initial: false,
      input: "기관 확인",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "사업별 공식 선발 결과",
      required: true,
      initial: false,
      input: "기관 확인",
      source: "시스템",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "주민등록 관련 서류",
      required: true,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "건강보험 관련 서류",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "연금·수급 관련 서류",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "장애·보훈 관련 서류",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "취업지원대상 관련 서류",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "경력증명서",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "교육이수증",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "자격증·면허증",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "기타 행정서류",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "서류 관리상태",
      required: true,
      initial: false,
      input: "자동 처리",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "정보 출처",
      required: true,
      initial: true,
      input: "자동 처리",
      source: "",
      section: "3.1.5.3. 정보 출처 (SEN-02, SEN-03)",
    },
    {
      field: "관련 원본",
      required: false,
      initial: true,
      input: "자동 처리",
      source: "",
      section: "3.1.5.3. 정보 출처 (SEN-02, SEN-03)",
    },
    {
      field: "본인 확인 상태",
      required: true,
      initial: true,
      input: "확인·수",
      source: "",
      section: "3.1.5.3. 정보 출처 (SEN-02, SEN-03)",
    },
    {
      field: "필수 개인정보 처리 안내·동의 상태",
      required: true,
      initial: true,
      input: "동의",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "행정정보 공동이용 동의",
      required: false,
      initial: false,
      input: "동의",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "선택정보 수집·이용 동의",
      required: false,
      initial: false,
      input: "동의",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "인터뷰·AI 처리 관련 동의",
      required: false,
      initial: true,
      input: "동의",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "외부 인재풀 공개 동의",
      required: false,
      initial: false,
      input: "동의",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "공개 가능 정보",
      required: false,
      initial: false,
      input: "선택형",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "마케팅 정보 수신 동의",
      required: false,
      initial: false,
      input: "동의",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "동의 변경 이력",
      required: true,
      initial: true,
      input: "자동 처리",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
  ];

  // model
  const SELF_ID = "S-SELF";
  const YES_NO = ["예", "아니오"];
  const RESPONSE_FOLLOWUPS = {
    previous: "previousDetails",
    communication: "communicationStory",
    teamwork: "teamworkStory",
    commuteLimited: "commuteDetails",
    tools: "toolsOther",
    support: "supportOther",
    preferred: "preferredDetails",
    avoided: "avoidedDetails",
  };
  const responseParent = (key) =>
    Object.keys(RESPONSE_FOLLOWUPS).find(
      (parent) => RESPONSE_FOLLOWUPS[parent] === key,
    ) || key;
  function responseFollowupActive(parent, values) {
    const value = values[parent];
    if (parent === "tools")
      return Array.isArray(value) && value.includes("기타");
    if (["support", "preferred", "avoided"].includes(parent))
      return (
        Array.isArray(value) &&
        value.some((item) => !["없음", "상관없음"].includes(item))
      );
    return value === "예";
  }
  const SCALE = ["그렇다", "보통이다", "아니다"];
  const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
  const PROGRAMS = ["노인공익활동사업", "노인역량활용사업", "공동체사업단"];
  const fieldSpec = (
    key,
    label,
    group,
    type = "text",
    options = [],
    required = false,
    initial = false,
  ) => ({ key, label, group, type, options, required, initial });
  const PROFILE_FIELDS = [
    fieldSpec("name", "성명", "기본정보", "text", [], true, true),
    fieldSpec("phone", "연락처", "기본정보", "tel", [], true, true),
    fieldSpec("birthday", "생년월일", "기본정보", "date", [], true),
    fieldSpec(
      "address",
      "주소 (시·구·동·상세주소)",
      "기본정보",
      "text",
      [],
      true,
    ),
    fieldSpec("emergency", "비상연락처·관계", "기본정보"),
    fieldSpec("education", "최종학력", "기본정보", "select", [
      "초졸 이하",
      "중졸",
      "고졸",
      "전문대졸",
      "대졸",
      "대학원 이상",
    ]),
    fieldSpec("household", "세대구성", "기본정보", "select", [
      "노인 독신",
      "노인 부부",
      "경제력 없는 가족과 동거",
      "경제력 있는 가족과 동거",
      "기타",
    ]),
    fieldSpec(
      "program",
      "참여 희망 사업유형",
      "기본정보",
      "select",
      PROGRAMS,
      true,
    ),
    fieldSpec(
      "previous",
      "이전 노인일자리 참여 경험",
      "기본정보",
      "select",
      YES_NO,
    ),
    fieldSpec("previousDetails", "이전 참여 사업명·기간", "기본정보"),
    fieldSpec(
      "walking",
      "쉬지 않고 걷기 편한 시간",
      "가능한 작업",
      "select",
      ["10분 이내", "10~30분", "30분 이상"],
      true,
    ),
    ...["계단", "경사로"].map((label, i) =>
      fieldSpec(
        "movement" + i,
        label + " 이동이 가능한가요?",
        "가능한 작업",
        "select",
        YES_NO,
        true,
      ),
    ),
    ...["서기", "앉기", "허리 굽힘"].flatMap((label, i) => [
      fieldSpec(
        "posture" + i,
        label + " 자세로 작업할 수 있나요?",
        "가능한 작업",
        "select",
        YES_NO,
        true,
      ),
      fieldSpec(
        "duration" + i,
        label + " 자세를 유지할 수 있는 시간",
        "가능한 작업",
        "select",
        ["10분 이내", "10~30분", "30분 이상"],
        true,
      ),
    ]),
    fieldSpec(
      "weight",
      "운반 가능한 물품 무게",
      "가능한 작업",
      "select",
      ["운반 어려움", "3kg 이하", "3~5kg", "5kg 초과"],
      true,
    ),
    fieldSpec(
      "carrying",
      "반복해서 물건을 옮길 수 있나요?",
      "가능한 작업",
      "select",
      YES_NO,
      true,
    ),
    ...["일반적인 손 사용", "정교한 손동작", "반복적인 손 사용"].map(
      (label, i) =>
        fieldSpec(
          "hands" + i,
          label + "이 가능한가요?",
          "가능한 작업",
          "select",
          SCALE,
          true,
        ),
    ),
    fieldSpec(
      "vision",
      "작은 글씨·물품을 확인할 수 있나요? (안경 사용 가능)",
      "가능한 작업",
      "select",
      SCALE,
      true,
    ),
    fieldSpec(
      "communication",
      "방문객을 안내하거나 응대한 경험이 있나요?",
      "가능한 작업",
      "select",
      YES_NO,
      true,
    ),
    fieldSpec(
      "communicationStory",
      "어떤 안내·응대 경험인가요?",
      "가능한 작업",
      "textarea",
    ),
    fieldSpec(
      "teamwork",
      "다른 사람과 함께 일한 경험이 있나요?",
      "가능한 작업",
      "select",
      YES_NO,
      true,
    ),
    fieldSpec(
      "teamworkStory",
      "함께 어떤 일을 했나요?",
      "가능한 작업",
      "textarea",
    ),
    fieldSpec(
      "office",
      "컴퓨터로 문서를 쓰거나 정보를 찾을 수 있나요?",
      "가능한 작업",
      "select",
      SCALE,
      true,
    ),
    fieldSpec(
      "records",
      "확인·기록할 수 있는 작업",
      "가능한 작업",
      "multi",
      [
        "지시 이해",
        "문서 확인",
        "수량 확인",
        "활동일지 작성",
        "문서 작성",
        "없음",
      ],
      true,
    ),
    fieldSpec(
      "tools",
      "사용할 수 있는 기기·도구",
      "가능한 작업",
      "multi",
      [
        "스마트폰",
        "컴퓨터",
        "키오스크",
        "청소·급식도구",
        "재봉도구",
        "기타",
        "없음",
      ],
      true,
    ),
    fieldSpec("toolsOther", "그 밖에 사용하는 도구", "가능한 작업"),
    fieldSpec(
      "support",
      "피하거나 조정해야 할 환경",
      "가능한 작업",
      "multi",
      [
        "야외활동",
        "반복 작업",
        "소음",
        "더위·추위",
        "중간 휴식",
        "업무 조정",
        "기타",
        "없음",
      ],
      true,
    ),
    fieldSpec("supportOther", "필요한 조정사항", "가능한 작업", "textarea"),
    fieldSpec(
      "regions",
      "희망 근무지역",
      "희망조건",
      "multi",
      [
        "대전 중구",
        "대전 동구",
        "대전 서구",
        "대전 유성구",
        "대전 대덕구",
        "상관없음",
      ],
      true,
      true,
    ),
    fieldSpec(
      "days",
      "가능한 요일",
      "희망조건",
      "multi",
      [...DAYS, "상관없음"],
      true,
      true,
    ),
    fieldSpec(
      "times",
      "가능한 시간대",
      "희망조건",
      "multi",
      ["오전", "오후", "저녁", "상관없음"],
      true,
      true,
    ),
    fieldSpec("weeklyDays", "주당 가능한 근무 일수", "희망조건", "select", [
      "1~2일",
      "3~4일",
      "5일 이상",
    ]),
    fieldSpec("weeklyHours", "주당 가능한 근무 시간", "희망조건", "select", [
      "10시간 이내",
      "10~20시간",
      "20시간 초과",
    ]),
    fieldSpec("startDate", "시작 가능일", "희망조건", "date"),
    fieldSpec(
      "commute",
      "최대 통근 시간",
      "희망조건",
      "select",
      ["15분 이내", "30분 이내", "1시간 이내"],
      true,
    ),
    fieldSpec(
      "transport",
      "출퇴근 수단",
      "희망조건",
      "multi",
      ["도보", "대중교통", "자가용", "기타"],
      true,
    ),
    fieldSpec(
      "commuteLimited",
      "통근에 어려움이 있나요?",
      "희망조건",
      "select",
      YES_NO,
      true,
    ),
    fieldSpec("commuteDetails", "통근 관련 제약사항", "희망조건", "textarea"),
    fieldSpec(
      "preferred",
      "선호하는 작업",
      "희망조건",
      "multi",
      [
        "돌봄",
        "교육",
        "안내",
        "급식 보조",
        "환경정비",
        "제작",
        "배송",
        "상관없음",
      ],
      true,
      true,
    ),
    fieldSpec(
      "avoided",
      "피하고 싶은 작업",
      "희망조건",
      "multi",
      [
        "장거리 이동",
        "무거운 운반",
        "반복 손 작업",
        "대인응대",
        "야외활동",
        "없음",
      ],
      true,
      true,
    ),
    fieldSpec(
      "preferredDetails",
      "하고 싶은 일을 더 알려주세요.",
      "희망조건",
      "textarea",
    ),
    fieldSpec(
      "avoidedDetails",
      "피하고 싶은 일을 더 알려주세요.",
      "희망조건",
      "textarea",
    ),
    ...[
      ["placePreference", "실내·실외", ["실내", "실외", "상관없음"]],
      ["teamPreference", "단독·협업", ["단독", "협업", "상관없음"]],
      [
        "contactPreference",
        "대인접촉 정도",
        ["적은 편", "많은 편", "상관없음"],
      ],
      [
        "varietyPreference",
        "반복·다양한 업무",
        ["반복 업무", "다양한 업무", "상관없음"],
      ],
      ["audiencePreference", "주요 활동 대상", ["아동", "어르신", "상관없음"]],
      [
        "activityPreference",
        "신체활동 수준",
        ["낮은 편", "활동적인 편", "상관없음"],
      ],
    ].map(([k, l, o]) => fieldSpec(k, l + " 선호", "희망조건", "select", o)),
    fieldSpec("motivation", "일하려는 가장 큰 이유", "희망조건", "select", [
      "소득 확보",
      "사회참여",
      "대인교류",
      "경험 활용",
      "기타",
    ]),
    fieldSpec("priority", "가장 중요한 근무조건", "희망조건", "select", [
      "근무시간",
      "거리",
      "업무내용",
      "보수",
    ]),
    fieldSpec("longTerm", "희망 근로 기간", "희망조건", "select", [
      "6개월 이내",
      "6개월~1년",
      "1년 이상",
    ]),
    fieldSpec(
      "learning",
      "새로운 업무를 배울 의향이 있나요?",
      "희망조건",
      "select",
      YES_NO,
    ),
    fieldSpec("workplace", "직장·기관명", "경력·경험"),
    fieldSpec(
      "role",
      "예전에 하셨던 일·역할",
      "경력·경험",
      "text",
      [],
      false,
      true,
    ),
    fieldSpec("period", "경험 기간", "경력·경험", "select", [
      "3년 미만",
      "3~10년",
      "10년 이상",
    ]),
    fieldSpec(
      "tasks",
      "직접 맡아 하신 일 (생활 속 작업도 가능)",
      "경력·경험",
      "textarea",
      [],
      true,
      true,
    ),
    fieldSpec(
      "experience",
      "생활·비공식 경험 분야",
      "경력·경험",
      "multi",
      [
        "요리",
        "돌봄",
        "제작",
        "교육",
        "판매",
        "수리",
        "자원봉사",
        "지역활동",
        "취미",
        "없음",
      ],
      false,
      true,
    ),
    fieldSpec(
      "story",
      "집·동네에서 해온 일과 역할",
      "경력·경험",
      "textarea",
      [],
      false,
      true,
    ),
    fieldSpec(
      "skills",
      "경험에서 확인한 수행 작업·역량",
      "경력·경험",
      "textarea",
      [],
      true,
      true,
    ),
    fieldSpec("course", "교육과정명", "교육·자격"),
    fieldSpec("coursePeriod", "교육기간·이수시간", "교육·자격"),
    fieldSpec("courseIssuer", "교육기관", "교육·자격"),
    fieldSpec("certificate", "자격증·면허명", "교육·자격"),
    fieldSpec("issuer", "자격 발급기관", "교육·자격"),
    fieldSpec("certificateDate", "취득연도", "교육·자격", "year"),
    fieldSpec(
      "privacy",
      "[필수] 개인정보 이용에 동의합니다",
      "확인·동의",
      "consent",
      [],
      true,
      true,
    ),
    fieldSpec(
      "aiConsent",
      "[선택] AI 정리에 동의합니다",
      "확인·동의",
      "consent",
      [],
      false,
      true,
    ),
    fieldSpec(
      "adminConsent",
      "[선택] 행정정보 공동이용에 동의합니다",
      "확인·동의",
      "consent",
    ),
    fieldSpec(
      "optionalConsent",
      "[선택] 선택정보 수집·이용에 동의합니다",
      "확인·동의",
      "consent",
    ),
    fieldSpec(
      "marketing",
      "[선택] 서비스 소식을 받겠습니다",
      "확인·동의",
      "consent",
    ),
  ];
  const PRD_FIELD_BINDINGS = {
    성명: ["name"],
    연락처: ["phone"],
    생년월일: ["birthday"],
    주소: ["address"],
    비상연락처: ["emergency"],
    최종학력: ["education"],
    세대구성: ["household"],
    "참여 희망 사업유형": ["program"],
    "이전 노인일자리 참여 이력": ["previous", "previousDetails"],
    근무지역: ["regions"],
    근무일정: ["days", "times", "weeklyDays", "weeklyHours", "startDate"],
    "통근 가능조건": [
      "commute",
      "transport",
      "commuteLimited",
      "commuteDetails",
    ],
    "보행·이동": ["walking", "movement0", "movement1"],
    "작업 자세": [
      "posture0",
      "duration0",
      "posture1",
      "duration1",
      "posture2",
      "duration2",
    ],
    "물품 운반": ["weight", "carrying"],
    "손 작업": ["hands0", "hands1", "hands2"],
    "시각적 확인": ["vision"],
    "의사소통·대인응대": ["communication", "communicationStory"],
    협업: ["teamwork", "teamworkStory"],
    사무역량: ["office"],
    "정보 확인·기록": ["records"],
    "디지털·도구 활용": ["tools", "toolsOther"],
    "작업환경·조정조건": ["support", "supportOther"],
    "선호·기피 작업": [
      "preferred",
      "avoided",
      "preferredDetails",
      "avoidedDetails",
    ],
    "근무환경 선호": [
      "placePreference",
      "teamPreference",
      "contactPreference",
      "varietyPreference",
      "audiencePreference",
      "activityPreference",
    ],
    "구직 동기": ["motivation"],
    "중요 근무조건": ["priority"],
    "장기 근로 의향": ["longTerm"],
    "새로운 업무 학습 의향": ["learning"],
    "직장명·기관명": ["workplace"],
    "직무·직책": ["role"],
    근무기간: ["period"],
    담당업무: ["tasks"],
    "생활·비공식 경험": ["experience", "story"],
    교육과정명: ["course"],
    교육기간: ["coursePeriod"],
    교육기관: ["courseIssuer"],
    "자격증·면허명": ["certificate"],
    취득기관: ["issuer"],
    취득연도: ["certificateDate"],
    "수행 경험·역량": ["skills"],
    "필수 개인정보 처리 안내·동의 상태": ["privacy"],
    "행정정보 공동이용 동의": ["adminConsent"],
    "선택정보 수집·이용 동의": ["optionalConsent"],
    "인터뷰·AI 처리 관련 동의": ["aiConsent"],
    "마케팅 정보 수신 동의": ["marketing"],
  };
  const DOCUMENT_TYPES = [
    "주민등록 관련 서류",
    "건강보험 관련 서류",
    "연금·수급 관련 서류",
    "장애·보훈 관련 서류",
    "취업지원대상 관련 서류",
    "경력증명서",
    "교육이수증",
    "자격증·면허증",
    "기타 행정서류",
  ];
  const DOCUMENT_STATUSES = ["미제출", "제출"];
  const ADMIN_FIELDS = [
    "공적연금·수급 상태",
    "소득인정액 확인",
    "세대구성 확인",
    "건강보험 자격",
    "장기요양 관련 사항",
    "장애 관련 사항",
    "취업지원대상 여부",
    "폐지수집 여부",
    "신규참여 여부",
  ];
  const JOB_CONDITION_KEYS = [
    "walking",
    "posture0",
    "posture1",
    "posture2",
    "weight",
    "carrying",
    "hands0",
    "hands1",
    "hands2",
    "vision",
    "communication",
    "teamwork",
    "office",
    "records",
    "tools",
  ];
  const nonempty = (v) =>
    Array.isArray(v)
      ? v.length > 0
      : typeof v === "boolean"
        ? v
        : !!String(v ?? "").trim();
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const timestamp = () => new Date().toISOString();
  function newProfile(id) {
    return {
      id,
      values: {},
      meta: {},
      history: [],
      documents: [],
      initialSaved: false,
      agency: {
        applicationStatus: "미신청",
        applicationRecorded: false,
        eligibility: "확인 필요",
        eligibilityRecorded: false,
        selection: "미확인",
        selectionRecorded: false,
        details: {},
      },
    };
  }
  function exampleValues(name = "김영숙") {
    const v = {};
    for (const f of PROFILE_FIELDS.filter((f) => f.required))
      v[f.key] =
        f.type === "multi"
          ? [f.options[0]]
          : f.type === "select"
            ? f.options[0]
            : f.type === "consent"
              ? true
              : "확인한 내용";
    return {
      ...v,
      name,
      phone: "01000000000",
      birthday: "1956-05-12",
      address: "대전 중구 (가상 주소)",
      program: PROGRAMS[0],
      regions: ["대전 중구"],
      days: ["월", "수", "금"],
      times: ["오전"],
      tasks: "급식 준비와 배식, 식기 정리를 했습니다.",
      skills: "재료 손질 · 배식 · 식기 정리",
      role: "급식 보조",
      story: "학교 급식실에서 이웃과 함께 식사를 준비했습니다.",
      period: "3~10년",
      preferred: ["급식 보조"],
      avoided: ["없음"],
      tools: ["청소·급식도구"],
      support: ["없음"],
      commuteLimited: "아니오",
      communication: "아니오",
      teamwork: "아니오",
      walking: "30분 이상",
      hands0: "그렇다",
      hands1: "그렇다",
      hands2: "그렇다",
      vision: "그렇다",
      privacy: true,
    };
  }
  function seedProfile(id, name, overrides = {}) {
    const p = newProfile(id);
    p.values = { ...exampleValues(name), ...overrides };
    p.initialSaved = true;
    p.participationType = JOB_TYPES[0];
    for (const key of Object.keys(p.values))
      p.meta[key] = {
        source: "본인 직접 입력",
        selfStatus: "확인 완료",
        at: "2026-11-10T00:00:00.000Z",
      };
    p.agency = {
      applicationStatus: "선발",
      applicationRecorded: true,
      eligibility: "충족",
      eligibilityRecorded: true,
      selection: "선발",
      selectionRecorded: true,
      selectionScore: id === "S-102" ? 85 : id === "S-103" ? 80 : 90,
      details: {},
    };
    p.history = [
      {
        key: "privacy",
        before: false,
        after: true,
        source: "본인 직접 입력",
        at: "2026-11-10T00:00:00.000Z",
      },
    ];
    p.documents = [
      { type: DOCUMENT_TYPES[0], name: "가상 제출서류", status: "제출" },
    ];
    return p;
  }
  function initialState() {
    return {
      version: 4,
      interviewPendingKeys: [],
      interviewRetryReady: false,
      interviewSaveKeys: [],
      responseFlowVersion: 2,
      documentReturn: null,
      profileDraftPaused: false,
      profileDraftScreen: null,
      responseModes: {},
      careerVoice: { voice: null, voiceDrafts: {} },
      careerReview: null,
      documentStep: 0,
      pendingDocuments: [],
      pendingDocument: null,
      certificatePhoto: false,
      initialInterviewVersion: 4,
      profilePages: {},
      interviewReviewIndex: 0,
      interviewReviewEditing: null,
      interviewResumeStep: null,
      conversation: newConversation(),
      businessAccounts: {},
      authSessions: {},
      seniorAccounts: {},
      seniorAccountPhone: null,
      authCases: {},
      accountConsents: {},
      role: "senior",
      drafts: {},
      scenario: "normal",
      profileTab: "기본정보",
      careerTab: "경력·경험",
      orgTab: "업무 프로필",
      homeView: null,
      interviewStep: 0,
      interviewMode: "initial",
      interviewKeys: [],
      interviewAnswers: {},
      candidate: null,
      interviewConfirmed: false,
      interests: {},
      consent: false,
      publish: { career: false, skills: false, wishes: false },
      consentHistory: [],
      profiles: {
        [SELF_ID]: newProfile(SELF_ID),
        "S-101": seedProfile("S-101", "박정호", {
          role: "시설 안내",
          tasks: "방문객 안내",
          skills: "안내·대인응대",
          preferred: ["안내"],
        }),
        "S-102": seedProfile("S-102", "이순자", {
          times: ["오후"],
          preferred: ["돌봄"],
        }),
        "S-103": seedProfile("S-103", "정순희"),
      },
      selectedSenior: "S-101",
      selectedJob: "J-01",
      jobs: [
        {
          id: "J-01",
          title: "지역관리도우미",
          program: PROGRAMS[0],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["월", "수", "금"],
          time: "오전",
          hours: "09~12시",
          pay: "월 29만 원 (가상 예시)",
          capacity: 2,
          occupied: 0,
          tasks: "시설 환경정비 · 급식 준비·정리",
          conditions: { hands2: "그렇다", posture0: "예" },
          preferred: "급식 보조",
          support: "중간 휴식 제공",
        },
        {
          id: "J-02",
          title: "시니어금융지원도우미",
          program: PROGRAMS[0],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["월", "수", "금"],
          time: "오전",
          hours: "09~12시",
          pay: "기관 확인 (가상 예시)",
          capacity: 1,
          occupied: 0,
          tasks: "방문객 안내 · 금융기관 업무 보조",
          conditions: { vision: "그렇다" },
          preferred: "안내",
          support: "직무 교육 제공",
        },
        {
          id: "J-03",
          title: "폐현수막재활용제작",
          program: PROGRAMS[0],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["월", "수", "금"],
          time: "오전",
          hours: "09~12시",
          pay: "기관 확인 (가상 예시)",
          capacity: 1,
          occupied: 0,
          tasks: "재단·재봉 · 생활용품 제작",
          conditions: { hands1: "그렇다", hands2: "그렇다", vision: "그렇다" },
          preferred: "제작",
          support: "작업 중 휴식",
        },
        {
          id: "J-04",
          title: "찾아가는 다례교실",
          program: PROGRAMS[1],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["화", "목"],
          time: "오후",
          hours: "14~17시",
          pay: "기관 확인 (가상 예시)",
          capacity: 2,
          occupied: 0,
          tasks: "아동 대상 전통예절·다례 체험 진행",
          conditions: { communication: "예" },
          preferred: "교육",
          support: "체험도구·교육 지원",
        },
        {
          id: "J-05",
          title: "노노케어 (실버헬퍼)",
          program: PROGRAMS[0],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["화", "목"],
          time: "오후",
          hours: "14~17시",
          pay: "기관 확인 (가상 예시)",
          capacity: 2,
          occupied: 0,
          tasks: "어르신 안부 확인·말벗 · 정서적 지원",
          conditions: { walking: "10~30분", communication: "예" },
          preferred: "돌봄",
          support: "방문 대상·이동 동선 안내",
        },
        {
          id: "J-06",
          title: "ESG자원순환활동",
          program: PROGRAMS[0],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["월", "수", "금"],
          time: "오전",
          hours: "09~12시",
          pay: "기관 확인 (가상 예시)",
          capacity: 2,
          occupied: 0,
          tasks: "종이팩·폐건전지 수거 · 협력처 소통·교환물품 전달",
          conditions: {
            walking: "10~30분",
            weight: "3kg 이하",
            carrying: "예",
          },
          preferred: "환경정비",
          support: "이동 동선과 운반 도구 제공",
        },
        {
          id: "J-07",
          title: "시니어택배",
          program: PROGRAMS[2],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["월", "수", "금"],
          time: "오후",
          hours: "13~16시",
          pay: "기관 확인 (가상 예시)",
          capacity: 2,
          occupied: 0,
          tasks: "아파트단지 내 택배 분류·운반·배송 · 배송지 확인",
          conditions: {
            walking: "30분 이상",
            weight: "3~5kg",
            records: "문서 확인",
          },
          preferred: "배송",
          support: "운반 도구·배송 구역 안내",
        },
      ].map((job, index) => ({
        ...job,
        type: JOB_TYPES[index % JOB_TYPES.length],
      })),
      proposals: [],
      matchResults: [],
      match: "setup",
      matchSelection: [],
      inquiries: [],
      inquirySent: false,
      inquiryFilter: "전체",
      talent: "P-101",
    };
  }
  function selfProfile() {
    return state.profiles[SELF_ID];
  }
  function currentProfile() {
    return state.profiles[state.selectedSenior] || selfProfile();
  }
  function fieldByKey(key) {
    return PROFILE_FIELDS.find((f) => f.key === key);
  }
  function fieldRequired(f, p) {
    const parent = responseParent(f.key);
    if (parent !== f.key && !responseFollowupActive(parent, p.values))
      return false;
    if (
      /^duration\d$/.test(f.key) &&
      p.values["posture" + f.key.slice(-1)] === "아니오"
    )
      return false;
    return f.required;
  }
  function personalProgress(p = selfProfile()) {
    const required = PROFILE_FIELDS.filter((f) => fieldRequired(f, p));
    const missing = required.filter(
      (f) =>
        !nonempty(p.values[f.key]) || p.meta[f.key]?.selfStatus !== "확인 완료",
    );
    return {
      total: required.length,
      done: required.length - missing.length,
      missing,
      complete: missing.length === 0,
    };
  }
  function requiredRowStatus(row, p) {
    const keys = PRD_FIELD_BINDINGS[row.field] || [],
      doc = p.documents.find((d) => d.type === DOCUMENT_TYPES[0]);
    const base = {
      key: row.field,
      label: row.field,
      keys,
      owner: "system",
      complete: false,
    };
    if (keys.length) {
      const required = keys.map(fieldByKey).filter((f) => fieldRequired(f, p));
      const missingKeys = required
        .filter(
          (f) =>
            !nonempty(p.values[f.key]) ||
            p.meta[f.key]?.selfStatus !== "확인 완료",
        )
        .map((f) => f.key);
      return {
        ...base,
        owner: row.input.includes("자동 처리") ? "review" : "self",
        missingKeys,
        complete: !missingKeys.length,
      };
    }
    switch (row.field) {
      case "신청자 식별번호":
        return { ...base, complete: nonempty(p.id) };
      case "현재 신청 상태":
        return {
          ...base,
          owner: "agency",
          complete:
            p.agency.applicationRecorded === true &&
            nonempty(p.agency.applicationStatus),
        };
      case "사업별 참여 자격":
        return {
          ...base,
          owner: "agency",
          complete:
            p.agency.eligibilityRecorded === true &&
            ["충족", "미충족"].includes(p.agency.eligibility),
        };
      case "사업별 공식 선발 결과":
        return {
          ...base,
          owner: "agency",
          complete:
            p.agency.selectionRecorded === true &&
            ["선발", "대기", "탈락"].includes(p.agency.selection),
        };
      case "주민등록 관련 서류":
        return {
          ...base,
          owner: "document",
          complete: !!doc?.name && doc.status === "제출",
        };
      case "서류 관리상태":
        return {
          ...base,
          complete:
            Array.isArray(p.documents) &&
            p.documents.every((d) => DOCUMENT_STATUSES.includes(d.status)),
        };
      case "정보 출처":
        return {
          ...base,
          complete:
            Object.keys(p.values).length > 0 &&
            Object.keys(p.values).every((k) => !!p.meta[k]?.source),
        };
      case "본인 확인 상태":
        return {
          ...base,
          owner: "review",
          complete:
            p.initialSaved &&
            Object.entries(p.values)
              .filter(([k, v]) => fieldByKey(k) && nonempty(v))
              .every(([k]) => p.meta[k]?.selfStatus === "확인 완료"),
        };
      case "동의 변경 이력":
        return {
          ...base,
          complete: p.history.some(
            (h) => fieldByKey(h.key)?.type === "consent",
          ),
        };
      default:
        throw new Error(
          "Missing completion rule for required PRD row: " + row.field,
        );
    }
  }
  function profileProgress(p = selfProfile()) {
    const rows = PRD_PROFILE_SCHEMA.filter((r) => r.required).map((r) =>
      requiredRowStatus(r, p),
    );
    const missing = rows.filter((r) => !r.complete);
    return {
      total: rows.length,
      done: rows.length - missing.length,
      missing,
      rows,
      complete: missing.length === 0,
    };
  }
  function activeProposal(seniorId) {
    return state.proposals.find(
      (p) =>
        p.seniorId === seniorId &&
        ["수락 대기", "배정 확정"].includes(p.status),
    );
  }
  function assignmentStatus(id) {
    return activeProposal(id)?.status || "미배정";
  }
  function remaining(job, excludeProposal = "") {
    return (
      job.capacity -
      job.occupied -
      state.proposals.filter(
        (p) =>
          p.jobId === job.id &&
          p.id !== excludeProposal &&
          ["수락 대기", "배정 확정"].includes(p.status),
      ).length
    );
  }
  function conditionMatches(key, actual, expected) {
    if (Array.isArray(actual)) return actual.includes(expected);
    const order =
      {
        walking: ["10분 이내", "10~30분", "30분 이상"],
        weight: ["운반 어려움", "3kg 이하", "3~5kg", "5kg 초과"],
      }[key] ||
      (fieldByKey(key)?.options === SCALE
        ? ["아니다", "보통이다", "그렇다"]
        : null);
    return order
      ? order.includes(actual) &&
          order.includes(expected) &&
          order.indexOf(actual) >= order.indexOf(expected)
      : actual === expected;
  }
  function compareJob(p, job) {
    return evaluateMatch(p, job);
  }
  function proposeAssignment(seniorId, jobId, note = "") {
    const p = state.profiles[seniorId],
      job = state.jobs.find((j) => j.id === jobId);
    if (!p || !job) return "시니어와 일자리를 선택해 주세요.";
    if (activeProposal(seniorId))
      return "이미 수락 대기 또는 확정된 배정이 있습니다.";
    if (remaining(job) <= 0) return "남은 정원이 없어 제안할 수 없습니다.";
    const c = compareJob(p, job);
    if (c.blocked.length) return c.blocked.join(" · ");

    const proposal = {
      id: "A-" + Date.now() + "-" + state.proposals.length,
      seniorId,
      jobId,
      status: "수락 대기",
      note,
      jobSnapshot: clone(job),
      createdAt: timestamp(),
      responseNote: "",
    };
    state.proposals.push(proposal);
    return "";
  }

  // matching
  const MATCH_LABELS = { FEASIBLE: "배치 가능", INFEASIBLE: "배치 불가" };
  const FIT_PARTS = [
    ["skill", "역량 관련성", 0.4],
    ["preference", "직무 선호", 0.25],
    ["region", "희망 근무지역", 0.25],
  ];
  function matchingFlow() {
    const flow = (state.matchingFlow ||= newMatchingFlow());
    ensureMatchingExclusionSnapshot(flow);
    if (Object.hasOwn(flow, "resultFingerprintMatches")) {
      flow.resultFingerprint = flow.resultFingerprintMatches
        ? JSON.stringify(state.matchResults)
        : "";
      delete flow.resultFingerprintMatches;
    }
    if (flow.candidatesOmitted) {
      delete flow.candidatesOmitted;
      flow.candidates = restoreMatchingCandidates(flow);
    }
    return flow;
  }
  function selectionScore(p) {
    const v = p?.agency.selectionScore;
    return v !== "" &&
      v !== null &&
      v !== undefined &&
      Number.isFinite(+v) &&
      +v >= 0
      ? +v
      : null;
  }

  function matchingFingerprint() {
    const f = matchingFlow();
    return JSON.stringify({
      type: f.type,
      profiles: f.ids.map((id) => {
        const p = state.profiles[id];
        return p
          ? {
              id,
              type: participationType(p),
              values: matchingRequiredProfile(p).values,
              complete: matchingProfileComplete(p),
              eligibility: p.agency.eligibility,
              selection: p.agency.selection,
              selectionScore: selectionScore(p),
              matchPaused: !!p.agency.matchPaused,
              ...(matchingParticipationWithdrawn(p)
                ? { participationWithdrawn: true }
                : {}),
            }
          : null;
      }),
      jobs: f.jobIds.map((id) => state.jobs.find((j) => j.id === id)),
      proposals: state.proposals
        .filter((p) => f.ids.includes(p.seniorId) || f.jobIds.includes(p.jobId))
        .map((p) => [p.id, p.seniorId, p.jobId, p.status]),
      exclusions: f.exclusions,
    });
  }

  function fitAssessment(p, job) {
    // Local demonstration using required profile answers only.
    const text = [p.values.tasks, p.values.skills].filter(Boolean).join(" "),
      tokens = [
        ...new Set(
          (job.tasks || "").split(/[\s·,]+/).filter((t) => t.length > 1),
        ),
      ];
    const hits = tokens.filter((t) => text.includes(t));
    const skill = Math.round(
      Math.min(95, 40 + (55 * hits.length) / Math.max(1, tokens.length)),
    );
    const preferred = p.values.preferred;
    const preference = preferred.includes(job.preferred)
      ? 90
      : preferred.includes("상관없음")
        ? 70
        : 50;
    const region = p.values.regions.includes(job.region)
      ? 100
      : p.values.regions.includes("상관없음")
        ? 70
        : 50;
    const components = { skill, preference, region },
      totalWeight = FIT_PARTS.reduce((sum, [, , weight]) => sum + weight, 0);
    return {
      score:
        Math.round(
          (FIT_PARTS.reduce(
            (sum, [key, , weight]) => sum + components[key] * weight,
            0,
          ) /
            totalWeight) *
            10,
        ) / 10,
      components,
      evidence: hits,
      partial: false,
    };
  }
  function evaluateMatch(p, job) {
    const excluded = matchingProfileExclusion(p, false);
    if (excluded)
      return {
        seniorId: p?.id,
        jobId: job.id,
        status: "EXCLUDED",
        blocked: [excluded],
        reasons: [],
        conditions: [],
        score: null,
        components: {},
        evidence: [],
        partial: false,
      };
    const blocked = [],
      reasons = [],
      conditions = [],
      v = p.values;
    const add = (label, passes, detail) => {
      conditions.push({
        label,
        status: passes ? "FEASIBLE" : "INFEASIBLE",
        detail,
      });
      (passes ? reasons : blocked).push(detail);
    };
    add("공식 자격·선발", true, "공식 참여 자격 충족 · 선발");
    if (matchingCalculationWithdrawal(p.id))
      add("참여 의사", false, "참여 의사 철회로 재배정 계산 제외");
    add(
      "참여 가능 유형",
      participationType(p) === job.type,
      participationType(p) === job.type
        ? "참여 가능 유형 일치"
        : "참여 가능 유형과 일자리 유형 불일치",
    );
    add(
      "사업유형",
      v.program === job.program,
      v.program === job.program ? "사업유형 일치" : "희망·선발 사업유형 불일치",
    );
    if (job.status === "CLOSED") add("모집 상태", false, "모집 종료된 일자리");
    if (
      state.proposals.some(
        (q) => q.seniorId === p.id && q.jobId === job.id && q.status === "거절",
      )
    )
      add("이전 배정 응답", false, "본인이 이전에 거절한 일자리");
    const exclusion = matchingFlow().exclusions.find(
      (e) =>
        e.seniorId === p.id &&
        e.jobId === job.id &&
        matchingExclusionAppliesToProfile(e, p),
    );
    if (exclusion)
      add("기관 배치 제외", false, matchingExclusionText(exclusion));
    const schedule =
      job.days?.length &&
      job.time &&
      (v.times.includes("상관없음") || v.times.includes(job.time)) &&
      (v.days.includes("상관없음") ||
        job.days.every((day) => v.days.includes(day)));
    add(
      "근무일정",
      schedule,
      schedule ? "근무일정 일치" : "근무 요일·시간 불일치",
    );
    for (const [key, expected] of Object.entries(job.conditions || {})) {
      const field = fieldByKey(key);
      if (!field?.required) continue;
      if (
        ["communication", "teamwork"].includes(key) &&
        !job.requiredExperience?.includes(key)
      )
        continue;
      const matches = conditionMatches(key, v[key], expected);
      add(
        field.label,
        matches,
        field.label + (matches ? " 충족" : " 조건 불일치"),
      );
    }
    if (v.support.some((x) => x !== "없음") && !job.support?.trim())
      add("작업환경 조정", false, "요청한 작업환경 조정 미제공");
    const status = blocked.length ? "INFEASIBLE" : "FEASIBLE",
      fit =
        status === "FEASIBLE"
          ? fitAssessment(p, job)
          : { score: null, components: {}, evidence: [], partial: false };
    if (v.preferred.includes(job.preferred)) reasons.unshift("선호 작업 일치");
    return {
      seniorId: p.id,
      jobId: job.id,
      status,
      blocked,
      reasons,
      conditions,
      ...fit,
    };
  }
  function allMatchCandidates(ids, jobIds) {
    return [...new Set(ids)].flatMap((id) => {
      const p = state.profiles[id];
      return matchingCalculationParticipant(p)
        ? [...new Set(jobIds)]
            .map((jobId) => state.jobs.find((j) => j.id === jobId))
            .filter((j) => j?.type === matchingType())
            .map((job) => evaluateMatch(p, job))
        : [];
    });
  }
  function optimizeCandidates(ids, jobIds, candidates, previous = []) {
    const people = [...new Set(ids)]
      .map((id) => state.profiles[id])
      .filter(matchingCalculationParticipant);
    const jobs = state.jobs.filter(
        (j) => jobIds.includes(j.id) && j.type === matchingType(),
      ),
      groups = [
        ...new Set(people.map(selectionScore).filter((x) => x !== null)),
      ].sort((a, b) => b - a);
    const n = people.length,
      bounds = [...groups.map(() => n), n, n, n * 10000];
    const encode = (values) =>
      values.reduce(
        (value, digit, index) =>
          value * BigInt(bounds[index] + 1) + BigInt(digit),
        0n,
      );
    const size = people.length + jobs.length + 2,
      source = size - 2,
      sink = size - 1,
      graph = Array.from({ length: size }, () => []);
    const edge = (from, to, cap, cost) => {
      const forward = { to, cap, cost, rev: graph[to].length },
        reverse = { to: from, cap: 0, cost: -cost, rev: graph[from].length };
      graph[from].push(forward);
      graph[to].push(reverse);
      return forward;
    };
    const links = [];
    people.forEach((p, i) => {
      if (selectionScore(p) === null || matchingCalculationWithdrawal(p.id))
        return;
      const priority = [
        ...groups.map((score) => (score === selectionScore(p) ? 1 : 0)),
        1,
        0,
        0,
      ];
      edge(source, i, 1, encode(priority));
      jobs.forEach((job, j) => {
        const c = candidates.find(
          (c) => c.seniorId === p.id && c.jobId === job.id,
        );
        if (c?.status !== "FEASIBLE") return;
        const values = bounds.map(() => 0);
        values[values.length - 2] =
          matchingFlow().round > 1 &&
          previous.some((r) => r.seniorId === p.id && r.jobId === job.id)
            ? 1
            : 0;
        values[values.length - 1] = Math.round((c.score || 0) * 100);
        links.push({
          seniorId: p.id,
          jobId: job.id,
          edge: edge(i, people.length + j, 1, encode(values)),
          candidate: c,
        });
      });
    });
    jobs.forEach((job, j) =>
      edge(people.length + j, sink, Math.max(0, remaining(job)), 0n),
    );
    // Successive maximum-cost augmenting paths with exact lexicographic BigInt weights.
    for (let flow = 0; flow < n; flow++) {
      const distance = Array(size).fill(null),
        parent = Array(size);
      distance[source] = 0n;
      for (let pass = 0; pass < size - 1; pass++) {
        let changed = false;
        for (let u = 0; u < size; u++) {
          if (distance[u] === null) continue;
          graph[u].forEach((e, k) => {
            if (
              e.cap > 0 &&
              (distance[e.to] === null || distance[e.to] < distance[u] + e.cost)
            ) {
              distance[e.to] = distance[u] + e.cost;
              parent[e.to] = [u, k];
              changed = true;
            }
          });
        }
        if (!changed) break;
      }
      if (distance[sink] === null || distance[sink] <= 0n) break;
      for (let v = sink; v !== source;) {
        const [u, k] = parent[v],
          e = graph[u][k];
        e.cap--;
        graph[v][e.rev].cap++;
        v = u;
      }
    }
    return people.map((p) => {
      const id = p.id;
      if (matchingCalculationWithdrawal(id))
        return {
          seniorId: id,
          jobId: null,
          status: "INFEASIBLE",
          reasonCode: "NO_LONGER_WILLING",
          reason: "참여 의사 철회로 재배정 계산 제외",
          score: null,
        };
      const selected = links.find(
        (link) => link.seniorId === id && link.edge.cap === 0,
      );
      if (selected) return { ...selected.candidate, note: "" };
      const options = candidates.filter((c) => c.seniorId === id);
      const reason = activeProposal(id)
        ? "수락 대기·확정 배정 보호"
        : !p
          ? "시니어 정보 없음"
          : selectionScore(p) === null
            ? "공식 선발 점수 미등록"
            : options.some((c) => c.status === "FEASIBLE")
              ? "공식 선발 점수·적합도·잔여 정원에 따라 미배정"
              : options
                  .flatMap((c) => c.blocked)
                  .filter((v, i, a) => a.indexOf(v) === i)
                  .join(" · ") || "선택한 일자리 없음";
      return {
        seniorId: id,
        jobId: null,
        status: "INFEASIBLE",
        reason,
        score: null,
      };
    });
  }
  function prepareMatching(ids, jobIds, retainWithdrawnResults = false) {
    const f = matchingFlow();
    if (f.stage === "offered") return "전달한 제안은 보호됩니다.";
    const retained = new Set(retainWithdrawnResults ? f.ids : []);
    for (const key of [
      "match-blocked-reason",
      "match-open-seniors",
      "match-detail-open",
      "match-page",
      "match-job-page",
      "match-query",
      "match-group",
      "match-job-filter",
      "match-condition",
      "match-view",
    ])
      delete (state.drafts["ORG-07"] || {})[key];
    for (const key of Object.keys(state.drafts["ORG-07"] || {}))
      if (key.startsWith("match-people-")) delete state.drafts["ORG-07"][key];
    f.ids = [...new Set(ids)].filter(
      (id) =>
        matchingSeniorSelectable(state.profiles[id]) ||
        (retained.has(id) &&
          matchingCalculationParticipant(state.profiles[id])),
    );
    f.jobIds = [...new Set(jobIds)].filter((id) =>
      state.jobs.some((j) => j.id === id && j.type === matchingType()),
    );
    state.matchResults = state.matchResults.filter((r) =>
      f.ids.includes(r.seniorId),
    );
    f.candidates = allMatchCandidates(f.ids, f.jobIds);
    f.stage = f.ids.length ? "checked" : "setup";
    f.exclusionsPending = false;
    f.planConfirmed = false;
    f.fingerprint = matchingFingerprint();
    f.proposalIds = [];
    state.match = f.ids.length ? "result" : "setup";
    return f.ids.length
      ? ""
      : "필수정보를 완성하고 선발된 시니어를 선택해 주세요.";
  }
  function computeMatching() {
    const f = matchingFlow(),
      previous = state.matchResults || [];
    if (
      !["checked", "result", "approved"].includes(f.stage) ||
      !f.ids.length ||
      !f.jobIds.length
    )
      return "대상을 선택하고 필수조건 검사를 먼저 실행해 주세요.";
    if (f.exclusionsPending || f.fingerprint !== matchingFingerprint())
      return "정보가 변경되었습니다. 필수조건 검사를 다시 실행해 주세요.";
    if (
      f.ids.some(
        (id) =>
          !activeProposal(id) &&
          !matchingCalculationWithdrawal(id) &&
          selectionScore(state.profiles[id]) === null,
      )
    )
      return "행정·선발 탭에서 공식 선발 점수를 등록해 주세요.";
    state.matchResults = optimizeCandidates(
      f.ids,
      f.jobIds,
      f.candidates,
      previous,
    );
    f.stage = "result";
    f.appliedExclusions = clone(f.exclusions);
    f.exclusionsPending = false;
    f.planConfirmed = false;
    f.fingerprint = matchingFingerprint();
    f.resultFingerprint = JSON.stringify(state.matchResults);
    return "";
  }
  function recomputeMatching(reason) {
    const f = matchingFlow(),
      before = clone(state);
    try {
      const preparationError = prepareMatching(f.ids, f.jobIds, true);
      // No eligible people is a return to target selection, as before. There is
      // no result panel to publish; retain its old exclusion snapshot internally.
      if (preparationError && f.stage === "setup" && !f.ids.length)
        return preparationError;
      const error = preparationError || computeMatching(reason);
      if (error) state = before;
      return error;
    } catch {
      state = before;
      return "가배정 계산을 완료하지 못했습니다. 다시 시도해 주세요.";
    }
  }
  function matchingIsStale() {
    const f = matchingFlow();
    return (
      !!f.exclusionsPending ||
      f.fingerprint !== matchingFingerprint() ||
      (["result", "approved"].includes(f.stage) &&
        f.resultFingerprint !== JSON.stringify(state.matchResults))
    );
  }
  function matchingReady() {
    const f = matchingFlow();
    if (f.exclusionsPending)
      return "조합 제외 변경사항을 반영하려면 전체 재계산을 실행해 주세요.";
    if (!state.matchResults.some((r) => r.jobId))
      return "제안할 수 있는 가배정이 없습니다.";
    if (matchingIsStale())
      return "정보가 변경되었습니다. 전체 재계산이 필요합니다.";
    return "";
  }
  function approveMatching() {
    const f = matchingFlow();
    if (f.stage !== "result")
      return "가배정 계산 후 전체 배치안을 승인해 주세요.";
    const error = matchingReady();
    if (error) return error;
    if (!matchingPlanConfirmed())
      return "전체 배정 현황과 미배정 사유별 인원, 배정 기준과 점수 안내를 확인한 뒤 확인 완료를 눌러 주세요.";
    f.stage = "approved";
    return "";
  }
  function sendMatchingOffers(deadline, note = "") {
    const f = matchingFlow(),
      error = matchingReady();
    if (error) return error;
    if (f.stage !== "approved") return "전체 배치안을 먼저 승인해 주세요.";
    if (!matchingPlanConfirmed())
      return "전체 배치안을 다시 확인하고 승인해 주세요.";
    const parsed = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(deadline || "")
      ? new Date(deadline + ":00+09:00")
      : new Date(NaN);
    if (!Number.isFinite(+parsed) || +parsed <= Date.now())
      return "미래의 응답 기한을 입력해 주세요. (한국 시간)";
    const planned = state.matchResults.filter((r) => r.jobId),
      backup = clone(state.proposals),
      created = [];
    if (
      planned.some(
        (r) =>
          participationType(state.profiles[r.seniorId]) !== f.type ||
          state.jobs.find((j) => j.id === r.jobId)?.type !== f.type,
      )
    )
      return "선택한 유형의 배치안으로 다시 계산해 주세요.";
    for (const r of planned) {
      const failure = proposeAssignment(r.seniorId, r.jobId, note);
      if (failure) {
        state.proposals = backup;
        return failure;
      }
      const proposal = state.proposals.at(-1);
      Object.assign(proposal, {
        type: f.type,
        round: f.round,
        responseDeadline: parsed.toISOString(),
        score: r.score,
      });
      created.push(proposal.id);
    }
    // Publish the senior-facing outcome only after the whole batch is delivered.
    // Provisional calculations and failed sends must not replace their home state.
    const publishedAt = timestamp(),
      selected = new Set(f.ids);
    for (const result of state.matchResults) {
      const profile = state.profiles[result.seniorId];
      if (!profile || !selected.has(result.seniorId)) continue;
      if (result.jobId) delete profile.assignmentOutcome;
      else
        profile.assignmentOutcome = {
          status: "unassigned",
          type: f.type,
          round: f.round,
          at: publishedAt,
          ...(result.seniorId === SELF_ID
            ? { accountPhone: matchingExclusionAccountPhone() }
            : {}),
          ...(result.reasonCode === "NO_LONGER_WILLING"
            ? { reasonCode: result.reasonCode }
            : {}),
        };
    }
    f.proposalIds = created;
    f.deadline = parsed.toISOString();
    f.stage = "offered";
    f.fingerprint = matchingFingerprint();
    return "";
  }
  function nextMatchingRound() {
    const f = matchingFlow();
    if (f.stage !== "offered") return "현재 회차의 제안을 먼저 전달해 주세요.";
    if (!f.deadline || Date.now() < new Date(f.deadline).getTime())
      return "응답 기한이 지난 뒤 다음 회차를 시작할 수 있습니다.";
    f.round++;
    f.stage = "setup";
    f.ids = [];
    f.jobIds = [];
    f.candidates = [];
    f.exclusionsPending = false;
    f.planConfirmed = false;
    f.proposalIds = [];
    state.match = "setup";
    state.matchSelection = visibleProfiles()
      .filter(matchingSeniorSelectable)
      .map((p) => p.id);
    state.drafts["ORG-07"] = {};
    return "";
  }

  // senior
  function displayValue(value) {
    return Array.isArray(value)
      ? value.join(" · ")
      : typeof value === "boolean"
        ? value
          ? "동의"
          : "미동의"
        : String(value ?? "");
  }
  function progressCard(p = selfProfile(), editable = true) {
    const progress = profileProgress(p),
      percent = Math.round((progress.done / progress.total) * 100);
    const owners = {
      self: "본인 작성",
      review: "내용 확인",
      document: "서류 등록",
      agency: "행정·선발 정보 등록",
      system: "자동 기록",
    };
    const item = (f) => {
      if (editable && f.owner === "self")
        return action(
          esc(f.label) + " 작성",
          "edit-field:" + f.missingKeys[0],
          "quiet",
        );
      if (editable && f.owner === "document")
        return action(esc(f.label) + " 등록", "documents", "quiet");
      if (editable && f.owner === "review")
        return action(
          esc(f.label) + " 확인",
          p.initialSaved ? "followup" : "initial",
          "quiet",
        );
      return row(esc(f.label), badge(owners[f.owner] + " 대기", "warn"));
    };
    return box(
      `<div class="row"><h3>내 프로필 작성 현황</h3><strong>${percent}%</strong></div><div class="progress" role="progressbar" aria-label="필수정보 충족률" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${percent}%"></i></div><p>${progress.complete ? "필요한 정보를 모두 채웠어요." : `확인할 정보 ${progress.missing.length}개`}</p><div class="missing-list">${progress.missing.slice(0, 3).map(item).join("")}</div><details><summary>전체 현황 보기</summary>${progress.rows.map((f) => row(esc(f.label), badge(f.complete ? "완료" : owners[f.owner] + " 필요", f.complete ? "" : "warn"))).join("")}</details>`,
      "soft",
    );
  }
  function jobDetail(job, proposal = false) {
    return (
      box("<h3>하는 일</h3><p>" + esc(job.tasks) + "</p>") +
      jobConditions(job, proposal)
    );
  }
  function jobConditions(job, proposal = false) {
    return (
      box(
        row("근무지역", esc(job.region)) +
          (job.place ? row("근무장소", esc(job.place)) : "") +
          row(
            "요일·시간",
            job.days.join("·") + " " + job.time + " " + esc(job.hours),
          ) +
          row("보수", esc(job.pay)) +
          row("사업 유형", esc(job.program)) +
          (proposal ? "" : row("남은 인원", remaining(job) + "명")),
      ) +
      box(
        "<h3>근무조건</h3>" +
          Object.entries(job.conditions)
            .map(([key, v]) => row(esc(fieldByKey(key).label), esc(v)))
            .join("") +
          row("받을 수 있는 지원", esc(job.support)),
      )
    );
  }

  function matchSteps(stage) {
    const steps = [
      ["setup", "대상 선택"],
      ["checked", "필수조건 판정"],
      ["result", "가배정 결과 확인"],
      ["approved", "일괄 제안"],
      ["offered", "응답·다음 회차"],
    ];
    return (
      '<ol class="match-steps" aria-label="매칭 진행 단계">' +
      steps
        .map(
          ([key, label], i) =>
            `<li${key === stage ? ' class="active" aria-current="step"' : ""}><span>${i + 1}</span>${label}</li>`,
        )
        .join("") +
      "</ol>"
    );
  }
  function matchBadge(status) {
    return badge(
      status === "EXCLUDED" ? "매칭 대상 제외" : MATCH_LABELS[status] || status,
    );
  }
  function matchJobName(id) {
    return state.jobs.find((j) => j.id === id)?.title || "미배정";
  }
  function matchDate(value) {
    return value
      ? new Date(value).toLocaleString("ko-KR", {
          timeZone: "Asia/Seoul",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }) + " (한국 시간)"
      : "미정";
  }
  function matchStats(items) {
    return (
      '<div class="stats match-stats' +
      (items.length === 2 ? " match-stats-two" : "") +
      '">' +
      items
        .map(
          ([label, value]) =>
            `<div class="stat"><small>${label}</small><strong>${esc(value)}</strong></div>`,
        )
        .join("") +
      "</div>"
    );
  }
  function matchingPolicy(expanded = false) {
    return (
      '<details class="match-policy"' +
      (expanded ? " open" : "") +
      "><summary>배정 기준과 점수 안내</summary><p>배정 순서: 공식 선발 점수별 배정 인원 → 전체 배정 인원 → 전체 적합도</p><p>2회차부터는 기존 가배정 유지 여부를 적합도보다 우선합니다.</p><p>필수정보를 완성한 시니어의 필수 항목만으로 판정합니다.</p><p>적합도: 역량 · 직무 선호 · 희망 근무지역의 비교 점수 (예시)</p></details>"
    );
  }
  function matchingScreen() {
    const f = matchingFlow(),
      d = state.drafts["ORG-07"] || {},
      stage = f.stage;
    const typeButtons =
      '<div class="match-type-tabs" role="group" aria-label="매칭할 일자리 유형">' +
      JOB_TYPES.map(
        (type) =>
          `<button type="button" class="button${type === f.type ? " primary" : ""}" data-action="matchingType:${type}" aria-pressed="${type === f.type}">${type}</button>`,
      ).join("") +
      "</div>";
    const head =
      intro("일괄 최적 매칭 결과") +
      typeButtons +
      '<p class="muted">' +
      esc(f.type) +
      " · " +
      f.round +
      "회차</p>" +
      matchSteps(stage);
    if (stage === "setup") return head + matchingSetupScreen();
    if (stage === "offered") {
      const proposals = state.proposals.filter((p) =>
          f.proposalIds.includes(p.id),
        ),
        expired = Date.now() >= new Date(f.deadline).getTime();
      const page = matchPage(proposals, d["match-response-page"]);
      return (
        head +
        matchStats(
          ["수락 대기", "배정 확정", "거절"].map((status) => [
            status,
            proposals.filter((p) => p.status === status).length + "명",
          ]),
        ) +
        notice("응답 기한: " + esc(matchDate(f.deadline))) +
        '<section id="match-responses" tabindex="-1">' +
        table(
          ["시니어", "제안 일자리", "응답", "응답 내용"],
          page.items.map((p) => [
            esc(state.profiles[p.seniorId]?.values.name),
            esc(p.jobSnapshot.title),
            badge(p.status),
            esc(
              p.status === "수락 대기"
                ? "응답을 기다리고 있습니다."
                : p.responseNote ||
                    (p.status === "배정 확정" ? "본인 수락" : "사유 미등록"),
            ),
          ]),
        ) +
        matchPager(page, "matchResponsePage", "명", "제안 응답") +
        "</section>" +
        box(
          "<h3>다음 회차 재배정</h3>" +
            (expired
              ? action("다음 회차 시작", "nextMatchRound", "primary")
              : '<p class="muted">응답 기한 이후 시작 가능</p>'),
        ) +
        matchingPolicy()
      );
    }
    const stale = matchingIsStale();
    const overview = matchingOverview();
    const changed = stale
      ? notice(
          f.exclusionsPending
            ? "제외 변경사항은 재계산 대기 중입니다. 현재 현황은 마지막 계산 결과입니다."
            : "프로필·일자리·응답 정보가 변경됐습니다. 전체 재계산 후 배치안을 다시 확인해 주세요.",
          "warn",
        )
      : "";
    if (stage === "checked") {
      const groups = matchingPeopleGroups(),
        counts = Object.entries(MATCH_PEOPLE_LABELS).map(([key, label]) => [
          label,
          groups[key].length + "명",
        ]);
      return (
        head +
        changed +
        matchingPendingExclusions() +
        matchStats(counts) +
        matchingPeopleList("feasible", groups) +
        matchingPeopleList("infeasible", groups) +
        matchingPolicy() +
        actions(
          stale
            ? action("전체 재계산", "recomputeMatch", "primary")
            : action("전체 최적 가배정 계산", "optimizeMatch", "primary"),
          action("대상 다시 선택", "resetMatch"),
        )
      );
    }
    const assigned = state.matchResults.filter((r) => r.jobId),
      confirmed = matchingPlanConfirmed();
    const controls =
      stage === "approved"
        ? box(
            "<h3>배치안 승인 완료 · 일괄 제안</h3>" +
              field(
                "응답 기한 (한국 시간)",
                "match-deadline",
                d["match-deadline"] || "",
                "datetime-local",
              ) +
              area(
                "제안에 함께 전달할 안내 (선택)",
                "match-note",
                d["match-note"] || "",
              ) +
              `<button type="button" class="button primary" data-action="sendMatchOffers"${stale ? " disabled" : ""}>${assigned.length}명에게 일괄 제안 보내기</button>`,
          )
        : box(
            "<h3>전체 배치안 확인</h3>" +
              row(
                "전체 배치안",
                badge(
                  stale ? "재계산 필요" : confirmed ? "확인 완료" : "확인 전",
                  confirmed ? "" : "warn",
                ),
              ) +
              actions(
                `<button type="button" class="button" data-action="confirmMatchPlan"${confirmed || stale || !assigned.length ? " disabled" : ""}>확인 완료</button>`,
                `<button type="button" class="button primary" data-action="approveMatch"${!confirmed || !assigned.length ? " disabled" : ""}>전체 배치안 승인</button>`,
              ),
          );
    return (
      head +
      changed +
      matchingPendingExclusions() +
      matchingBatchSummary(overview) +
      matchingDetails(overview) +
      matchingPolicy(true) +
      controls +
      actions(
        action("전체 재계산", "recomputeMatch", stale ? "primary" : ""),
        action("대상 다시 선택", "resetMatch"),
      )
    );
  }
  function matchingExclusions() {
    const exclusions = matchingAppliedExclusions(),
      d = state.drafts["ORG-07"] || {},
      page = matchPage(exclusions, d["match-exclusion-page"]);
    if (!exclusions.length) return "";
    const results = new Map(
      state.matchResults.map((result) => [result.seniorId, result]),
    );
    const rows = page.items.map((e) => {
      const result = results.get(e.seniorId),
        jobTitle = (id) => state.jobs.find((job) => job.id === id)?.title || id;
      const outcome = result?.jobId
        ? badge(result.jobId === e.jobId ? "가배정" : "다른 일자리 가배정") +
          "<br>" +
          esc(jobTitle(result.jobId))
        : badge(
            result?.reasonCode === "NO_LONGER_WILLING"
              ? "미배정 · 배치조건 불일치"
              : result
                ? "미배정"
                : "매칭 대상 아님",
            "warn",
          );
      const control = matchingPairExclusion(e.seniorId, e.jobId)
        ? action("제외 해제", matchingExclusionAction("restoreMatchPair", e))
        : '<button type="button" class="button" disabled>해제 예정</button>';
      return [
        esc(state.profiles[e.seniorId]?.values.name || e.seniorId) +
          " → " +
          esc(jobTitle(e.jobId)),
        esc(matchingExclusionText(e)),
        outcome,
        control,
      ];
    });
    return (
      '<details class="match-candidates" id="match-exclusions" tabindex="-1" open><summary>제외한 조합 ' +
      exclusions.length +
      "건</summary>" +
      table(["제외한 조합", "제외 사유", "가배정 결과", "변경"], rows) +
      matchPager(page, "matchExclusionPage", "건", "제외한 조합") +
      "</details>"
    );
  }
  function recommendation() {
    const f = matchingFlow(),
      p = currentProfile(),
      r = state.matchResults.find((r) => r.seniorId === p.id),
      job = state.jobs.find(
        (j) => j.id === (state.selectedMatchJob || r?.jobId),
      ),
      options = f.candidates.filter((c) => c.seniorId === p.id);
    if (!job) {
      if (["result", "approved"].includes(f.stage))
        return (
          intro(esc(p.values.name) + " · 미배정 결과") +
          box(
            "<h3>미배정 사유</h3><p>" + esc(matchingResultReason(r)) + "</p>",
          ) +
          actions(
            action("시니어 정보", "senior:" + p.id),
            go("전체 배치안으로", "ORG-07", "primary"),
          )
        );
      const page = matchPage(
        options,
        (state.drafts["ORG-08"] || {})["candidate-page"],
      );
      return (
        intro(esc(p.values.name) + " · 후보 조합") +
        '<section id="match-person-candidates" tabindex="-1">' +
        (options.length
          ? table(
              ["일자리", "필수조건", "사유", "상세"],
              page.items.map((c) => [
                esc(matchJobName(c.jobId)),
                matchingCandidateBadge(c),
                esc(
                  matchingPairExclusion(c.seniorId, c.jobId)
                    ? matchingExclusionText(
                        matchingPairExclusion(c.seniorId, c.jobId),
                      )
                    : c.blocked.join(" · ") || "잔여 정원·공식 우선순위로 비교",
                ),
                action("상세", "candidate:" + p.id + ":" + c.jobId),
              ]),
            ) + matchPager(page, "candidatePage", "곳", "후보 일자리")
          : notice(
              "일괄 매칭에서 대상과 일자리를 선택한 뒤 필수조건을 검사해 주세요.",
            )) +
        "</section>" +
        go("일괄 매칭으로", "ORG-07")
      );
    }
    const c =
        (f.exclusionsPending &&
          f.candidates.find(
            (candidate) =>
              candidate.seniorId === p.id && candidate.jobId === job.id,
          )) ||
        evaluateMatch(p, job),
      d = matchingExclusionDraft(),
      active = activeProposal(p.id),
      editable =
        ["checked", "result", "approved"].includes(f.stage) &&
        f.ids.includes(p.id) &&
        f.jobIds.includes(job.id) &&
        !active;
    if (c.status === "EXCLUDED")
      return (
        intro(esc(p.values.name) + " · 매칭 대상 제외") +
        notice(esc(c.blocked.join(" · "))) +
        go("대상 선택으로", "ORG-07")
      );
    const scores = box(
      "<h3>공식 선발과 적합도</h3>" +
        row("공식 선발 점수", String(selectionScore(p) ?? "미등록")) +
        row("적합도 (예시)", c.score === null ? "미평가" : c.score + " / 100") +
        table(
          ["구성", "기준 가중치", "점수"],
          FIT_PARTS.map(([key, label, weight]) => [
            label,
            Math.round(
              (weight / FIT_PARTS.reduce((sum, [, , w]) => sum + w, 0)) * 1000,
            ) /
              10 +
              "%",
            c.components[key] === null || c.components[key] === undefined
              ? "미평가"
              : c.components[key] + " / 100",
          ]),
        ),
    );
    const reasons = box(
      "<h3>추천 근거</h3>" +
        c.reasons.map((t) => "<p>" + esc(t) + "</p>").join("") +
        (c.evidence.length
          ? "<p>경험·수행 업무의 공통 표현: " +
            esc(c.evidence.join(" · ")) +
            "</p>"
          : ""),
    );
    const detail =
      d["match-reason-category"] === "OTHER"
        ? `<label class="field">구체적인 사유 (필수)<textarea name="match-reason" required>${esc(d["match-reason"] || "")}</textarea></label>`
        : "";
    const withdrawalNotice =
      d["match-reason-category"] === "NO_LONGER_WILLING"
        ? notice(
            "전체 재계산 후 이 어르신은 배치조건 불일치로 처리되며, 이후 모든 일자리의 재배정 계산에서 제외됩니다.",
            "warn",
          )
        : "";
    const exclusion = matchingPairExclusion(p.id, job.id),
      applied = matchingAppliedPairExclusion(p.id, job.id),
      change = matchingPairExclusionChange(p.id, job.id),
      record = exclusion || applied;
    const controls = record
      ? box(
          "<h3>조합 제외</h3>" +
            badge(
              change === "added"
                ? "제외 예정"
                : change === "removed"
                  ? "제외 해제 예정"
                  : change === "updated"
                    ? "제외 사유 변경 예정"
                    : "제외됨",
              change ? "warn" : "",
            ) +
            row("제외 사유", esc(matchingExclusionText(record))) +
            (change ? '<p class="muted">전체 재계산 후 반영됩니다.</p>' : "") +
            (record.category === "NO_LONGER_WILLING"
              ? '<p class="muted">참여 의사 철회는 모든 일자리의 재배정 계산에 적용됩니다.</p>'
              : "") +
            (editable
              ? action(
                  change === "added"
                    ? "제외 취소"
                    : change === "removed"
                      ? "해제 취소"
                      : change === "updated"
                        ? "변경 취소"
                        : "제외 해제",
                  matchingExclusionAction(
                    ["removed", "updated"].includes(change)
                      ? "cancelRestoreMatchPair"
                      : "restoreMatchPair",
                    record,
                  ),
                )
              : ""),
        )
      : editable
        ? box(
            "<h3>조합 제외</h3>" +
              matchSelect(
                "제외 사유",
                "match-reason-category",
                [
                  ["", "선택해 주세요"],
                  ...Object.entries(MATCH_EXCLUSION_REASONS),
                ],
                d["match-reason-category"] || "",
              ) +
              detail +
              withdrawalNotice +
              action("해당 조합 제외", "excludeMatch"),
          )
        : "";
    return (
      intro(esc(p.values.name) + " → " + esc(job.title)) +
      matchBadge(c.status) +
      (active
        ? badge(active.status)
        : matchingIsStale()
          ? notice("정보가 변경됐습니다. 전체 재계산이 필요합니다.", "warn")
          : "") +
      table(
        ["필수조건", "판정", "근거"],
        c.conditions.map((x) => [
          esc(x.label),
          matchBadge(x.status),
          esc(x.detail),
        ]),
      ) +
      `<div class="split"><section>${scores}</section><section>${reasons}</section></div>` +
      controls +
      matchingPolicy() +
      actions(
        action("시니어 정보", "senior:" + p.id),
        action("일자리 조건", "orgjob:" + job.id),
        go("전체 배치안으로", "ORG-07", "primary"),
      )
    );
  }
  function handleMatching(name, d) {
    const f = matchingFlow();
    if (
      /^(matchResponsePage|matchExclusionPage|matchPendingExclusionPage|candidatePage):/.test(
        name,
      )
    ) {
      const [command, value] = name.split(":"),
        config = {
          matchResponsePage: [
            "ORG-07",
            "match-response-page",
            "match-responses",
            ["offered"],
          ],
          matchExclusionPage: [
            "ORG-07",
            "match-exclusion-page",
            "match-exclusions",
            ["result", "approved"],
          ],
          matchPendingExclusionPage: [
            "ORG-07",
            "match-pending-exclusion-page",
            "match-pending-exclusions",
            ["checked", "result", "approved"],
          ],
          candidatePage: [
            "ORG-08",
            "candidate-page",
            "match-person-candidates",
            ["checked", "result", "approved", "offered"],
          ],
        }[command];
      if (current !== config[0] || !config[3].includes(f.stage)) return true;
      state.drafts[current] = {
        ...state.drafts[current],
        ...d,
        [config[1]]: Number(value) || 1,
      };
      render();
      const target = root?.ownerDocument.getElementById(config[2]);
      target?.scrollIntoView?.({ block: "start" });
      target?.focus?.({ preventScroll: true });
      return true;
    }
    if (name.startsWith("matchPersonJobsPage:")) {
      if (current !== "ORG-07" || f.stage !== "checked") return true;
      const [, kind, encoded, value] = name.split(":");
      if (!Object.hasOwn(MATCH_PEOPLE_LABELS, kind)) return true;
      let id;
      try {
        id = decodeURIComponent(encoded);
      } catch {
        return true;
      }
      const prefix = "match-people-" + kind + "-",
        draft = { ...state.drafts["ORG-07"], ...d };
      if (
        !matchingPeoplePage(kind, draft).items.some(
          (person) => person.seniorId === id,
        ) ||
        !draft[prefix + "open"]?.includes(id)
      )
        return true;
      draft[prefix + "jobs-page-" + id] = Number(value) || 1;
      state.drafts["ORG-07"] = draft;
      render();
      const target = root?.ownerDocument.getElementById(
        "match-person-" + kind + "-" + id,
      );
      target?.scrollIntoView?.({ block: "start" });
      return true;
    }
    if (name.startsWith("matchingType:")) {
      if (current !== "ORG-07") return true;
      const type = name.slice("matchingType:".length);
      if (!JOB_TYPES.includes(type) || type === f.type) return true;
      const before = clone(state);
      switchMatchingType(type, { ...state.drafts["ORG-07"], ...d });
      if (!save()) {
        state = before;
        toast("저장하지 못했습니다. 다시 시도해 주세요.");
      }
      render();
      return true;
    }
    if (
      /^(filterMatchPeople|resetMatchPeople|matchPeoplePage|toggleMatchPerson):/.test(
        name,
      )
    ) {
      if (current !== "ORG-07" || f.stage !== "checked") return true;
      const [command, kind, value] = name.split(":");
      if (!Object.hasOwn(MATCH_PEOPLE_LABELS, kind)) return true;
      const prefix = "match-people-" + kind + "-",
        draft = { ...state.drafts["ORG-07"], ...d };
      let id;
      if (command === "toggleMatchPerson") {
        try {
          id = decodeURIComponent(value);
        } catch {
          return true;
        }
        if (
          !matchingPeoplePage(kind, draft).items.some(
            (person) => person.seniorId === id,
          )
        )
          return true;
        const expanded = new Set(
          Array.isArray(draft[prefix + "open"]) ? draft[prefix + "open"] : [],
        );
        if (expanded.has(id)) expanded.delete(id);
        else expanded.add(id);
        draft[prefix + "open"] = [...expanded];
      } else {
        draft[prefix + "page"] =
          command === "matchPeoplePage" ? Number(value) || 1 : 1;
        if (command === "resetMatchPeople") draft[prefix + "query"] = "";
      }
      state.drafts["ORG-07"] = draft;
      render();
      const target = root?.ownerDocument.getElementById(
        command === "toggleMatchPerson"
          ? "match-person-toggle-" + kind + "-" + id
          : "match-people-" + kind,
      );
      if (command !== "toggleMatchPerson")
        target?.scrollIntoView?.({ block: "start" });
      target?.focus?.({ preventScroll: true });
      return true;
    }
    if (
      [
        "toggleMatchDetails",
        "filterMatchDetails",
        "resetMatchFilters",
      ].includes(name) ||
      /^(matchGroup|matchJob|matchView|matchPage|matchJobPage):/.test(name)
    ) {
      if (current !== "ORG-07" || !["result", "approved"].includes(f.stage))
        return true;
      const draft = (state.drafts["ORG-07"] = {
          ...state.drafts["ORG-07"],
          ...d,
        }),
        [command, value] = name.split(":");
      delete draft["match-view"];
      delete draft["match-condition"];
      if (name === "toggleMatchDetails")
        draft["match-detail-open"] = !(Object.hasOwn(draft, "match-detail-open")
          ? draft["match-detail-open"]
          : true);
      else if (command === "matchPage")
        draft["match-page"] = Number(value) || 1;
      else if (command === "matchJobPage")
        draft["match-job-page"] = Number(value) || 1;
      else {
        draft["match-detail-open"] = true;
        draft["match-page"] = 1;
        if (
          name === "resetMatchFilters" ||
          command === "matchGroup" ||
          command === "matchJob" ||
          command === "matchView"
        ) {
          draft["match-group"] = "assigned";
          draft["match-job-filter"] = "all";
          draft["match-query"] = "";
        }
        if (command === "matchGroup")
          draft["match-group"] = [
            "assigned",
            "unassigned",
            ...MATCH_REASON_GROUPS.map((g) => g.id),
          ].includes(value)
            ? value
            : "assigned";
        if (command === "matchJob") {
          draft["match-job-filter"] = value;
          draft["match-group"] = "assigned";
        }
      }
      render();
      const target = root?.ownerDocument.getElementById(
        command === "matchJobPage" ? "match-jobs" : "match-roster",
      );
      target?.scrollIntoView?.({ block: "start" });
      target?.focus?.({ preventScroll: true });
      return true;
    }
    const persist = (before) => {
      if (save()) return true;
      state = before;
      render();
      toast(
        "저장하지 못했습니다. 변경 전 상태를 유지합니다. 다시 시도해 주세요.",
      );
      return false;
    };
    if (
      [
        "filterMatchSetup",
        "resetMatchSetupFilters",
        "filterMatchSetupJobs",
        "resetMatchSetupJobFilters",
      ].includes(name) ||
      name.startsWith("matchSetupPage:") ||
      name.startsWith("matchSetupJobPage:")
    ) {
      if (current !== "ORG-07" || f.stage !== "setup") return true;
      const jobs =
          ["filterMatchSetupJobs", "resetMatchSetupJobFilters"].includes(
            name,
          ) || name.startsWith("matchSetupJobPage:"),
        pageKey = jobs ? "match-work-page" : "match-pick-page";
      const before = clone(state),
        draft = captureMatchingSetup({ ...state.drafts["ORG-07"], ...d });
      draft[pageKey] = name.startsWith(
        jobs ? "matchSetupJobPage:" : "matchSetupPage:",
      )
        ? Number(name.split(":")[1]) || 1
        : 1;
      if (name === "resetMatchSetupFilters") draft["match-pick-query"] = "";
      if (name === "resetMatchSetupJobFilters") draft["match-work-query"] = "";
      state.drafts["ORG-07"] = draft;
      if (persist(before)) {
        render();
        const target = root?.ownerDocument.getElementById(
          jobs ? "match-setup-jobs" : "match-setup-people",
        );
        target?.scrollIntoView?.({ block: "start" });
        target?.focus?.({ preventScroll: true });
      }
      return true;
    }
    if (["selectAllMatchJobs", "clearAllMatchJobs"].includes(name)) {
      if (current !== "ORG-07" || f.stage !== "setup") return true;
      const available = new Set(matchingJobs().map((j) => j.id));
      if (!available.size) return true;
      const before = clone(state),
        draft = captureMatchingSetup({ ...state.drafts["ORG-07"], ...d });
      for (const job of state.jobs)
        draft["match-job-" + job.id] =
          name === "selectAllMatchJobs" && available.has(job.id);
      state.drafts["ORG-07"] = draft;
      if (persist(before)) render();
      return true;
    }
    if (["selectAllMatchSeniors", "clearAllMatchSeniors"].includes(name)) {
      if (current !== "ORG-07" || f.stage !== "setup") return true;
      const ids = matchingProfiles()
        .filter(matchingSeniorSelectable)
        .map((p) => p.id);
      if (!ids.length) return true;
      const before = clone(state),
        draft = { ...state.drafts["ORG-07"], ...d };
      for (const key of Object.keys(draft))
        if (key.startsWith("match-senior-")) delete draft[key];
      for (const id of ids)
        draft["match-senior-" + id] = name === "selectAllMatchSeniors";
      state.drafts["ORG-07"] = draft;
      state.matchSelection = name === "selectAllMatchSeniors" ? ids : [];
      if (persist(before)) render();
      return true;
    }
    if (name.startsWith("candidate:")) {
      const [, seniorId, jobId] = name.split(":");
      state.selectedSenior = seniorId;
      state.selectedMatchJob = jobId;
      state.drafts["ORG-08"] = {};
      navigate("ORG-08", true);
      return true;
    }
    if (/^(restoreMatch|restoreMatchPair|cancelRestoreMatchPair):/.test(name)) {
      if (!["checked", "result", "approved"].includes(f.stage)) {
        if (f.stage === "offered")
          toast("전달한 제안은 다음 회차에서 변경해 주세요.");
        return true;
      }
      const [command, first, second] = name.split(":");
      let i, record;
      if (command === "restoreMatch") {
        i = Number(first);
        if (
          !Number.isInteger(i) ||
          !f.exclusions[i] ||
          !matchingExclusionAppliesToProfile(f.exclusions[i])
        )
          return true;
        record = f.exclusions[i];
      } else {
        let seniorId, jobId;
        try {
          seniorId = decodeURIComponent(first);
          jobId = decodeURIComponent(second);
        } catch {
          return true;
        }
        i = f.exclusions.findIndex(
          (e) =>
            e.seniorId === seniorId &&
            e.jobId === jobId &&
            matchingExclusionAppliesToProfile(e),
        );
        record =
          command === "cancelRestoreMatchPair"
            ? matchingAppliedPairExclusion(seniorId, jobId)
            : f.exclusions[i];
        if (!record) return true;
      }
      if (activeProposal(record.seniorId)) {
        toast("수락 대기·확정 배정은 변경할 수 없습니다.");
        return true;
      }
      const before = clone(state),
        wasApplied = !!matchingAppliedPairExclusion(
          record.seniorId,
          record.jobId,
        );
      if (command === "cancelRestoreMatchPair") {
        if (i < 0) f.exclusions.push(clone(record));
        else f.exclusions[i] = clone(record);
      } else f.exclusions.splice(i, 1);
      markMatchingExclusionsChanged();
      if (!persist(before)) return true;
      render();
      toast(
        command === "cancelRestoreMatchPair" || !wasApplied
          ? "변경 예정을 취소했습니다."
          : "제외 해제를 예약했습니다. 전체 재계산 후 반영됩니다.",
      );
      return true;
    }
    const names = [
      "runMatch",
      "optimizeMatch",
      "recomputeMatch",
      "resetMatch",
      "confirmMatchPlan",
      "approveMatch",
      "sendMatchOffers",
      "nextMatchRound",
      "excludeMatch",
      "adjustMatch",
      "sendProposal",
      "saveMatch",
    ];
    if (!names.includes(name)) return false;
    if (f.stage === "offered" && name !== "nextMatchRound") {
      toast(
        "전달한 제안은 보호됩니다. 응답 기간 종료 후 다음 회차를 시작해 주세요.",
      );
      return true;
    }
    const before = clone(state);
    let error = "";
    if (name === "runMatch") {
      const draft = { ...state.drafts["ORG-07"], ...d },
        eligible = new Set(
          matchingProfiles()
            .filter(matchingSeniorSelectable)
            .map((p) => p.id),
        ),
        available = new Set(matchingJobs().map((j) => j.id));
      const ids = Object.keys(draft)
          .filter(
            (k) =>
              k.startsWith("match-senior-") &&
              draft[k] &&
              eligible.has(k.slice(13)),
          )
          .map((k) => k.slice(13)),
        jobs = Object.keys(draft)
          .filter(
            (k) =>
              k.startsWith("match-job-") &&
              draft[k] &&
              available.has(k.slice(10)),
          )
          .map((k) => k.slice(10));
      if (!ids.length || !jobs.length)
        error = "시니어와 일자리를 각각 선택해 주세요.";
      else {
        state.matchSelection = ids;
        prepareMatching(ids, jobs);
      }
    } else if (name === "optimizeMatch")
      error = f.exclusionsPending
        ? recomputeMatching("조합 제외 반영")
        : computeMatching();
    else if (name === "recomputeMatch")
      error = recomputeMatching("조건 변경·전체 재계산");
    else if (name === "resetMatch") {
      f.stage = "setup";
      f.planConfirmed = false;
      state.match = "setup";
      state.drafts["ORG-07"] = {};
    } else if (name === "confirmMatchPlan")
      error =
        current === "ORG-07"
          ? confirmMatchingPlan()
          : "가배정 결과에서 전체 배치안을 확인해 주세요.";
    else if (name === "approveMatch") error = approveMatching();
    else if (name === "sendMatchOffers")
      error = sendMatchingOffers(d["match-deadline"], d["match-note"]);
    else if (name === "nextMatchRound") error = nextMatchingRound();
    else if (["adjustMatch", "sendProposal"].includes(name))
      error = "전체 배치안을 확인·승인한 뒤 일괄 제안해 주세요.";
    else if (name === "saveMatch") toast("배치안은 자동으로 저장됩니다.");
    else {
      const p = currentProfile(),
        jobId =
          state.selectedMatchJob ||
          state.matchResults.find((r) => r.seniorId === p.id)?.jobId,
        job = state.jobs.find((j) => j.id === jobId);
      if (
        !job ||
        !f.ids.includes(p.id) ||
        !f.jobIds.includes(jobId) ||
        !["checked", "result", "approved"].includes(f.stage)
      )
        error = "필수조건 검사 후 후보 조합을 선택해 주세요.";
      else if (activeProposal(p.id))
        error = "수락 대기·확정 배정은 변경할 수 없습니다.";
      else if (matchingPairExclusion(p.id, jobId)) {
        render();
        toast("이미 제외한 조합입니다.");
        return true;
      } else {
        const category = d["match-reason-category"],
          reason =
            category === "OTHER" ? String(d["match-reason"] || "").trim() : "";
        if (!Object.hasOwn(MATCH_EXCLUSION_REASONS, category))
          error = "제외 사유를 선택해 주세요.";
        else if (category === "OTHER" && !reason)
          error = "기타를 선택한 경우 구체적인 사유를 입력해 주세요.";
        else {
          const record = {
            seniorId: p.id,
            jobId,
            category,
            reason,
            at: timestamp(),
            ...(p.id === SELF_ID && category === "NO_LONGER_WILLING"
              ? { accountPhone: matchingExclusionAccountPhone() }
              : {}),
          };
          f.exclusions.push(record);
          markMatchingExclusionsChanged();
          state.drafts["ORG-08"] = {};
          if (!persist(before)) return true;
          render();
          toast("제외 예정으로 추가했습니다. 전체 재계산 후 반영됩니다.");
          return true;
        }
      }
    }
    if (!persist(before)) return true;
    render();
    if (error) toast(error);
    else if (name === "sendMatchOffers")
      toast("전체 배치안을 전달하고 정원을 확보했습니다.");
    return true;
  }

  // agency
  function visibleProfiles() {
    return Object.values(state.profiles).filter((p) => p.values.name);
  }
  function agencyStats() {
    return [
      [
        "배정 확정",
        state.proposals.filter((p) => p.status === "배정 확정").length,
      ],
      [
        "수락 대기",
        state.proposals.filter((p) => p.status === "수락 대기").length,
      ],
      ["미배정", visibleProfiles().filter((p) => !activeProposal(p.id)).length],
      ["남은 정원", state.jobs.reduce((n, j) => n + remaining(j), 0)],
    ]
      .map(
        ([l, n]) =>
          `<div class="stat"><small>${l}</small><strong>${n}</strong></div>`,
      )
      .join("");
  }
  function agencyDashboard() {
    return (
      intro("오늘 확인할 업무", "대전중구시니어클럽") +
      `<div class="stats">${agencyStats()}</div><div class="split"><section>` +
      box(
        "<h3>일괄 매칭과 배정 제안</h3>" +
          go("매칭 시작하기", "ORG-07", "primary"),
        "soft",
      ) +
      box(
        "<h3>배정 진행 현황</h3>" +
          state.proposals
            .slice(-4)
            .map((p) =>
              row(
                esc(state.profiles[p.seniorId]?.values.name),
                badge(p.status),
              ),
            )
            .join("") +
          go("인력풀에서 확인", "ORG-02"),
      ) +
      "</section><section>" +
      box(
        "<h3>민간 수요처 문의</h3>" +
          inquirySummary(true) +
          action("전체 문의 관리", "inquiries:전체"),
      ) +
      "</section></div>"
    );
  }
  function agencyList() {
    const d = state.drafts["ORG-02"] || {},
      page = agencyListPage(d);
    return (
      intro("시니어 인력풀") +
      `<div class="fields">${field("이름·경력 검색", "senior-query", d["senior-query"] || "")}${select("참여 가능 유형", "participation-type", ["전체", ...JOB_TYPES, "-"], d["participation-type"] || "전체")}${select("공식 선발 상태", "selection", ["전체", "선발", "심사", "대기", "탈락"], d.selection)}${select("프로필 작성 상태", "profileStatus", ["전체", "작성 완료", "작성 중"], d.profileStatus)}${select("배정 상태", "assignmentStatus", ["전체", "배정 확정", "수락 대기", "미배정"], d.assignmentStatus)}</div>` +
      action("시니어 조회", "searchSeniors") +
      '<section id="senior-pool-roster" tabindex="-1">' +
      (page.items.length
        ? table(
            [
              "시니어",
              "참여 가능 유형",
              "경험·희망",
              "공식 선발",
              "프로필 작성",
              "배정 상태",
              "상세",
            ],
            page.items.map((p) => [
              esc(p.values.name),
              esc(participationTypeLabel(p)),
              esc(p.values.role || p.values.tasks || "작성 중"),
              p.agency.selection,
              badge(
                profileRegistrationComplete(p) ? "작성 완료" : "작성 중",
                profileRegistrationComplete(p) ? "" : "warn",
              ),
              badge(assignmentStatus(p.id)),
              action("열람", "senior:" + p.id),
            ]),
          )
        : '<div class="empty">검색 결과가 없습니다.</div>') +
      matchPager(page, "seniorPoolPage") +
      "</section>"
    );
  }
  function agencyProfile() {
    const p = currentProfile(),
      v = p.values;
    let body = "";
    if (state.orgTab === "업무 프로필")
      body =
        box(
          "<h3>경력·경험·희망조건</h3>" +
            row("참여 가능 유형", esc(participationTypeLabel(p))) +
            [
              "name",
              "role",
              "tasks",
              "story",
              "skills",
              "regions",
              "days",
              "times",
              "preferred",
              "avoided",
            ]
              .map((k) =>
                row(
                  esc(fieldByKey(k).label),
                  esc(displayValue(v[k]) || "미입력"),
                ),
              )
              .join(""),
        ) + progressCard(p, false);
    else if (state.orgTab === "수행조건")
      body = table(
        ["수행조건", "본인 응답"],
        PROFILE_FIELDS.filter(
          (f) => f.group === "가능한 작업" && nonempty(v[f.key]),
        ).map((f) => [esc(f.label), esc(displayValue(v[f.key]))]),
      );
    else if (state.orgTab === "행정·선발")
      body =
        select(
          "현재 신청 상태",
          "application-status",
          ["미신청", "접수", "심사", "선발", "대기", "탈락"],
          p.agency.applicationStatus || "미신청",
        ) +
        select(
          "공식 참여 자격",
          "eligibility",
          ["확인 필요", "충족", "미충족"],
          p.agency.eligibility,
        ) +
        select(
          "공식 선발 결과",
          "official-status",
          ["미확인", "선발", "대기", "탈락"],
          p.agency.selection,
        ) +
        box(
          "<h3>배정 우선순위</h3>" +
            field(
              "공식 선발 점수",
              "selection-score",
              p.agency.selectionScore ?? "",
              "number",
            ),
        ) +
        `<div class="fields">${ADMIN_FIELDS.map((label, i) => field(label + " (해당 시)", "admin-" + i, p.agency.details[i] || "")).join("")}</div>`;
    else if (state.orgTab === "제출서류·출처") {
      const page = agencyDocumentsPage();
      body =
        table(
          ["정보", "출처", "본인 확인"],
          Object.entries(p.meta)
            .sort(([a], [b]) => (a === "privacy") - (b === "privacy"))
            .map(([k, m]) => [
              esc(fieldByKey(k)?.label || k),
              esc(m.source),
              esc(m.selfStatus),
            ]),
        ) +
        box(
          "<h3>제출서류</h3>" +
            page.items
              .map((doc) =>
                row(esc(doc.type) + " · " + esc(doc.name), badge(doc.status)),
              )
              .join("") +
            (page.total
              ? page.pages > 1
                ? matchPager(page, "agencyDocumentPage", "건", "제출서류")
                : ""
              : "<p>제출한 서류가 없습니다.</p>"),
        );
    } else body = box("<p>확인할 정보 탭을 선택해 주세요.</p>");
    return (
      intro(esc(v.name || "작성 중인 시니어") + " · 상세", p.id) +
      tabs(
        "orgTab",
        ["업무 프로필", "수행조건", "행정·선발", "제출서류·출처"],
        state.orgTab,
      ) +
      body +
      actions(
        ...(state.orgTab === "행정·선발"
          ? [action("행정·선발 정보 저장", "saveAdministration", "primary")]
          : []),
        go("인력풀로", "ORG-02", "quiet"),
      )
    );
  }

  function agencyJobs() {
    const d = state.drafts["ORG-04"] || {},
      capacityFilter = d["org-job-remaining"] || "전체",
      page = agencyJobsPage(d);
    const filters = `<div class="fields job-pool-filters">${field("일자리·업무 검색", "org-job-query", d["org-job-query"] || "")}${select("일자리 유형", "org-job-type", ["전체", ...JOB_TYPES], d["org-job-type"] || "전체")}${select("남은 인원", "org-job-remaining", ["전체", "있음", "없음"], capacityFilter)}</div>`;
    return (
      intro("일자리풀") +
      actions(action("새 일자리 등록", "newJob", "primary")) +
      filters +
      action("일자리 조회", "searchOrgJobs") +
      '<section id="job-pool-roster" tabindex="-1">' +
      (!page.items.length
        ? '<div class="empty">일자리가 없습니다.</div>'
        : table(
            [
              "일자리",
              "유형",
              "시간",
              "정원",
              "기배치",
              "수락 대기",
              "확정",
              "남은 인원",
              "상세",
            ],
            page.items.map((j) => [
              esc(j.title),
              esc(jobTypeLabel(j)),
              j.days.join("·") + " " + j.time,
              j.capacity,
              j.occupied,
              state.proposals.filter(
                (p) => p.jobId === j.id && p.status === "수락 대기",
              ).length,
              state.proposals.filter(
                (p) => p.jobId === j.id && p.status === "배정 확정",
              ).length,
              remaining(j),
              action("열람", "orgjob:" + j.id),
            ]),
          )) +
      matchPager(page, "jobPoolPage", "곳") +
      "</section>" +
      go("일괄 매칭", "ORG-07")
    );
  }
  function jobEditor() {
    const job = state.jobs.find((j) => j.id === state.editJob) || {
      title: "",
      type: "",
      program: PROGRAMS[0],
      region: "대전 중구",
      days: [],
      time: "오전",
      hours: "",
      pay: "",
      capacity: 1,
      occupied: 0,
      tasks: "",
      conditions: {},
      preferred: "",
      support: "",
    };
    return (
      intro(state.editJob ? "일자리 수정" : "새 일자리 등록") +
      `<div class="fields">${field("일자리명", "job-title", job.title)}${select("일자리 유형", "job-type", ["선택해 주세요", ...JOB_TYPES], job.type || "선택해 주세요")}${select("모집 상태", "job-status", ["모집 중", "모집 종료"], job.status === "CLOSED" ? "모집 종료" : "모집 중")}${field("근무지·상세 주소", "job-place", job.place || "")}${select("사업 유형", "job-program", PROGRAMS, job.program)}${select("근무지역", "job-region", fieldByKey("regions").options, job.region)}${select("근무 시간대", "job-time", ["오전", "오후", "저녁"], job.time)}${field("상세 시간", "job-hours", job.hours)}${field("총 정원", "capacity", job.capacity, "number")}${field("기배치 인원", "occupied", job.occupied, "number")}</div>` +
      `<fieldset class="choice-field"><legend>근무 요일</legend><div class="chips">${DAYS.map((day) => `<label><input type="checkbox" name="job-days" value="${day}" data-multi ${job.days.includes(day) ? "checked" : ""}>${day}</label>`).join("")}</div></fieldset>` +
      area("구체적인 수행 작업", "job-tasks", job.tasks) +
      box(
        "<h3>직무 필수조건</h3>" +
          JOB_CONDITION_KEYS.map((key) =>
            select(
              fieldByKey(key).label,
              "condition-" + key,
              ["요구하지 않음", ...fieldByKey(key).options],
              job.conditions[key] || "요구하지 않음",
            ),
          ).join(""),
      ) +
      select(
        "선호 작업·경험",
        "job-preferred",
        [
          "상관없음",
          ...fieldByKey("preferred").options.filter((x) => x !== "상관없음"),
        ],
        job.preferred,
      ) +
      area("제공 가능한 지원·업무 조정", "job-support", job.support) +
      field("활동비·보수 안내", "job-pay", job.pay) +
      actions(
        action("일자리 저장", "saveJob", "primary"),
        action("임시저장", "draftJob"),
        go("목록", "ORG-04", "quiet"),
      )
    );
  }
  function selectedJobs() {
    return state.jobs.filter((j) => remaining(j) > 0 && j.status !== "CLOSED");
  }
  function agencyContent(id) {
    switch (id) {
      case "ORG-01":
        return agencyDashboard();
      case "ORG-02":
        return agencyList();
      case "ORG-03":
        return agencyProfile();
      case "ORG-04":
        return agencyJobs();
      case "ORG-05":
        return jobEditor();
      case "ORG-06": {
        const j =
          state.jobs.find((j) => j.id === state.selectedJob) || state.jobs[0];
        return (
          intro(esc(j.title), "일자리 유형: " + esc(jobTypeLabel(j))) +
          jobDetail(j) +
          actions(
            action("요구조건 수정", "editJob"),
            go("일괄 매칭", "ORG-07", "primary"),
            go("목록", "ORG-04"),
          )
        );
      }
      case "ORG-07":
        return matchingScreen();
      case "ORG-08":
        return recommendation();
    }
  }
  function handleAgency(name, d) {
    if (handleMatching(name, d)) return true;
    if (name === "searchSeniors" || name.startsWith("seniorPoolPage:")) {
      if (current !== "ORG-02") return true;
      state.drafts["ORG-02"] = {
        ...state.drafts["ORG-02"],
        ...d,
        "senior-page":
          name === "searchSeniors"
            ? 1
            : Number(name.slice("seniorPoolPage:".length)) || 1,
      };
      render();
      const target = elementById("senior-pool-roster");
      target?.scrollIntoView?.({ block: "start" });
      target?.focus?.({ preventScroll: true });
      return true;
    }
    if (name === "searchOrgJobs" || name.startsWith("jobPoolPage:")) {
      if (current !== "ORG-04") return true;
      state.drafts["ORG-04"] = {
        ...state.drafts["ORG-04"],
        ...d,
        "org-job-page":
          name === "searchOrgJobs"
            ? 1
            : Number(name.slice("jobPoolPage:".length)) || 1,
      };
      render();
      const target = elementById("job-pool-roster");
      target?.scrollIntoView?.({ block: "start" });
      target?.focus?.({ preventScroll: true });
      return true;
    }
    if (name.startsWith("agencyDocumentPage:")) {
      if (current !== "ORG-03") return true;
      state.drafts["ORG-03"] = {
        ...state.drafts["ORG-03"],
        ...d,
        "document-page": Number(name.slice("agencyDocumentPage:".length)) || 1,
      };
      render();
      return true;
    }
    if (name.startsWith("senior:") || name.startsWith("recommend:")) {
      state.orgTab = "업무 프로필";
      state.selectedSenior = name.split(":")[1];
      state.selectedMatchJob = null;
      state.drafts["ORG-03"] = {};
      state.drafts["ORG-08"] = {};
      navigate(name.startsWith("senior:") ? "ORG-03" : "ORG-08");
      return true;
    }
    if (name.startsWith("orgjob:")) {
      state.selectedJob = name.slice(7);
      navigate("ORG-06");
      return true;
    }
    switch (name) {
      case "saveAdministration": {
        const p = currentProfile();
        if (
          Object.hasOwn(d, "selection-score") &&
          String(d["selection-score"]).trim() &&
          (!Number.isFinite(+d["selection-score"]) || +d["selection-score"] < 0)
        ) {
          toast("선발 점수는 0 이상의 숫자로 입력해 주세요.");
          break;
        }
        if (Object.hasOwn(d, "selection-score"))
          p.agency.selectionScore = String(d["selection-score"]).trim()
            ? +d["selection-score"]
            : null;
        if (Object.hasOwn(d, "application-status")) {
          p.agency.applicationStatus = d["application-status"];
          p.agency.applicationRecorded = true;
        }
        if (Object.hasOwn(d, "eligibility")) {
          p.agency.eligibility = d.eligibility;
          p.agency.eligibilityRecorded = ["충족", "미충족"].includes(
            d.eligibility,
          );
        }
        if (Object.hasOwn(d, "official-status")) {
          p.agency.selection = d["official-status"];
          p.agency.selectionRecorded = ["선발", "대기", "탈락"].includes(
            d["official-status"],
          );
        }
        state.homeView = null;
        for (let i = 0; i < ADMIN_FIELDS.length; i++)
          if (Object.hasOwn(d, "admin-" + i))
            p.agency.details[i] = d["admin-" + i];
        state.drafts["ORG-03"] = {};
        save();
        render();
        toast("행정·선발 정보를 저장했습니다.");
        break;
      }
      case "newJob":
        state.editJob = null;
        state.drafts["ORG-05"] = clone(
          state.jobDrafts?.[state.editJob || "new"] || {},
        );
        navigate("ORG-05");
        break;
      case "editJob":
        state.editJob = state.selectedJob;
        state.drafts["ORG-05"] = {};
        navigate("ORG-05");
        break;
      case "saveJob": {
        if (!JOB_TYPES.includes(d["job-type"])) {
          toast("일자리 유형을 선택해 주세요.");
          break;
        }
        if (
          !["job-title", "job-tasks", "job-region", "job-hours"].every((k) =>
            d[k]?.trim(),
          ) ||
          !d["job-days"]?.length ||
          !Number.isInteger(+d.capacity) ||
          +d.capacity < 1 ||
          !Number.isInteger(+d.occupied) ||
          +d.occupied < 0 ||
          +d.occupied > +d.capacity
        ) {
          toast("필수 항목과 정원·기배치 인원·요일을 확인해 주세요.");
          break;
        }
        if (
          state.editJob &&
          state.proposals.some(
            (p) =>
              p.jobId === state.editJob &&
              ["수락 대기", "배정 확정"].includes(p.status),
          )
        ) {
          toast("진행 중인 제안·확정 배정이 있어 조건을 변경할 수 없습니다.");
          break;
        }
        const job = {
          id: state.editJob || "J-" + Date.now(),
          title: d["job-title"],
          type: d["job-type"],
          place: d["job-place"]?.trim() || "",
          status: d["job-status"] === "모집 종료" ? "CLOSED" : "OPEN",
          program: d["job-program"],
          region: d["job-region"],
          days: d["job-days"],
          time: d["job-time"],
          hours: d["job-hours"],
          capacity: +d.capacity,
          occupied: +d.occupied,
          tasks: d["job-tasks"],
          conditions: {},
          preferred: d["job-preferred"],
          support: d["job-support"],
          pay: d["job-pay"] || "기관 확인",
        };
        for (const key of JOB_CONDITION_KEYS)
          if (
            d["condition-" + key] &&
            d["condition-" + key] !== "요구하지 않음"
          )
            job.conditions[key] = d["condition-" + key];
        const index = state.jobs.findIndex((j) => j.id === job.id),
          previousType = state.jobs[index]?.type;
        if (index < 0) state.jobs.push(job);
        else state.jobs[index] = job;
        state.selectedJob = job.id;
        if (
          matchingFlow().stage !== "offered" &&
          [previousType, job.type].includes(matchingType())
        ) {
          matchingFlow().stage = "setup";
          matchingFlow().planConfirmed = false;
          state.match = "setup";
        }
        state.drafts["ORG-05"] = {};
        delete state.jobDrafts?.[state.editJob || "new"];
        save();
        navigate("ORG-06", true);
        toast("일자리 조건과 정원을 저장했습니다.");
        break;
      }
      case "draftJob":
        save();
        toast("작성 중인 일자리를 임시저장했습니다.");
        break;
      default:
        return false;
    }
    save();
    return true;
  }
  const INQUIRY_STATUSES = ["신규", "처리 중", "완료"];
  function inquiryStatus(value) {
    return (
      {
        "연락 중": "처리 중",
        보류: "처리 중",
        HOLD: "처리 중",
        "연계 완료": "완료",
        종료: "완료",
      }[value] || (INQUIRY_STATUSES.includes(value) ? value : "신규")
    );
  }
  function migrateInquiryState(data) {
    for (const key of [
      "company",
      "contact-name",
      "contact-phone",
      "contact-email",
    ])
      delete data.drafts?.["BUS-03"]?.[key];
    for (const q of data.inquiries || []) {
      q.status = inquiryStatus(q.status);
      for (const key of [
        "history",
        "legacyStatus",
        "holdReason",
        "heldAt",
        "heldBy",
      ])
        delete q[key];
    }
    if (data.inquiryFilter && data.inquiryFilter !== "전체")
      data.inquiryFilter = inquiryStatus(data.inquiryFilter);
    const d = data.drafts?.["ORG-09"],
      q =
        (data.inquiries || []).find((q) => q.id === data.selectedInquiry) ||
        (data.inquiries || [])[0];
    if (d && q && Object.hasOwn(d, "inquiry-note")) {
      d["inquiry-note-" + q.id] ??= d["inquiry-note"];
      delete d["inquiry-note"];
    }
    if (d)
      for (const key of Object.keys(d))
        if (key === "inquiry-status" || key.startsWith("inquiry-hold-"))
          delete d[key];
  }
  function inquiryCounts() {
    const counts = {
      전체: state.inquiries.length,
      ...Object.fromEntries(INQUIRY_STATUSES.map((s) => [s, 0])),
    };
    for (const q of state.inquiries) counts[inquiryStatus(q.status)]++;
    return counts;
  }
  function inquirySummary(compact = false) {
    const counts = inquiryCounts(),
      filter = state.inquiryFilter || "전체";
    return (
      `<div class="inquiry-summary${compact ? " compact" : ""}" aria-label="문의 상태별 건수">` +
      ["전체", ...INQUIRY_STATUSES]
        .map(
          (status) =>
            `<button class="inquiry-stat${!compact && filter === status ? " active" : ""}" data-action="inquiries:${status}"${compact ? "" : ` aria-pressed="${filter === status}"`}><span>${status === "전체" ? "전체 문의" : status}</span><strong>${counts[status]}<small>건</small></strong></button>`,
        )
        .join("") +
      "</div>"
    );
  }
  function inquiryBadge(q) {
    const status = inquiryStatus(q.status);
    return badge(
      status,
      status === "신규" ? "warn" : status === "처리 중" ? "blue" : "",
    );
  }
  function filteredInquiries() {
    const filter = state.inquiryFilter || "전체";
    return state.inquiries
      .filter((q) => filter === "전체" || inquiryStatus(q.status) === filter)
      .slice()
      .sort(
        (a, b) =>
          String(b.at || "").localeCompare(String(a.at || "")) ||
          b.id.localeCompare(a.id),
      );
  }
  function selectedAgencyInquiry() {
    const list = agencyInquiryPage().items;
    return list.find((q) => q.id === state.selectedInquiry) || list[0];
  }
  function inquiryDate(value) {
    if (!value) return "기록 없음";
    const date = new Date(value);
    return Number.isFinite(+date)
      ? date.toLocaleString("ko-KR", {
          timeZone: "Asia/Seoul",
          year: "numeric",
          month: "numeric",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })
      : "기록 없음";
  }
  function inquiryHandler() {
    return desktopSignedIn("org")
      ? state.drafts["ORG-JOIN"]?.name?.trim() || "기관 담당자"
      : "기관 담당자 (시연)";
  }
  function agencyInquiries() {
    const page = agencyInquiryPage(),
      list = page.items,
      q = selectedAgencyInquiry(),
      d = state.drafts["ORG-09"] || {},
      filter = state.inquiryFilter || "전체";
    const listing = list.length
      ? table(
          ["접수번호·접수일", "기업·기관", "관심 인재", "상태", "상세"],
          list.map((item) => [
            esc(item.id) +
              "<br><small>" +
              esc(inquiryDate(item.at)) +
              "</small>",
            esc(item.company),
            esc(item.talentId || inquiryLabel(item)),
            inquiryBadge(item),
            action(
              item.id === q?.id ? "선택됨" : "보기",
              "inquiry:" + item.id,
              item.id === q?.id ? "active" : "",
            ),
          ]),
        )
      : `<div class="empty">${state.inquiries.length ? esc(filter) + " 상태의 문의가 없습니다." : "접수된 문의가 없습니다."}</div>`;
    let detail = "";
    if (q) {
      const status = inquiryStatus(q.status),
        noteKey = "inquiry-note-" + q.id;
      const controls =
        status === "신규"
          ? action("처리 시작", "startInquiry:" + q.id, "primary")
          : status === "처리 중"
            ? action("처리 완료", "completeInquiry:" + q.id, "primary")
            : action("다시 처리", "reopenInquiry:" + q.id);
      detail = box(
        '<div class="inquiry-detail-heading"><h3>문의 상세 · ' +
          esc(q.id) +
          "</h3>" +
          inquiryBadge(q) +
          "</div>" +
          row("기업·기관", esc(q.company)) +
          row("문의 담당자", esc(q.contactName)) +
          row("회신 연락처", esc(q.phone)) +
          row("이메일", esc(q.email || "없음")) +
          row("문의 유형", inquiryLabel(q)) +
          row("문의 내용", esc(q.body)) +
          row("지원사업 상담", q.support ? "요청" : "미요청") +
          row("접수일", esc(inquiryDate(q.at))) +
          (q.handledBy ? row("처리 담당자", esc(q.handledBy)) : "") +
          (q.startedAt ? row("처리 시작", esc(inquiryDate(q.startedAt))) : "") +
          (q.completedAt
            ? row("처리 완료", esc(inquiryDate(q.completedAt)))
            : "") +
          (q.seniorId
            ? action("관심 인재의 기관 프로필", "senior:" + q.seniorId)
            : "") +
          area("연락·상담 메모", noteKey, d[noteKey] ?? q.note ?? "") +
          actions(controls, action("메모 저장", "saveInquiryNote:" + q.id)),
      );
    }
    return (
      intro("민간 수요처 문의 관리") +
      inquirySummary() +
      listing +
      matchPager(page, "inquiryPage", "건", "문의 목록") +
      detail
    );
  }
  function handleInquiryManagement(name, d) {
    if (name.startsWith("inquiries:")) {
      const filter = name.slice(10);
      if (!["전체", ...INQUIRY_STATUSES].includes(filter)) return true;
      state.inquiryFilter = filter;
      state.selectedInquiry = null;
      state.drafts["ORG-09"] ||= {};
      state.drafts["ORG-09"]["inquiry-page"] = 1;
      if (current === "ORG-09") render();
      else navigate("ORG-09");
      return true;
    }
    if (name.startsWith("inquiryPage:")) {
      if (current !== "ORG-09") return true;
      state.drafts["ORG-09"] ||= {};
      const page = matchPage(filteredInquiries(), name.slice(12));
      state.drafts["ORG-09"]["inquiry-page"] = page.page;
      state.selectedInquiry = page.items[0]?.id || null;
      render();
      return true;
    }
    if (name.startsWith("inquiry:")) {
      const id = name.slice(8);
      if (agencyInquiryPage().items.some((q) => q.id === id)) {
        state.selectedInquiry = id;
        render();
      }
      return true;
    }
    const [operation, id] = name.split(":");
    if (
      ![
        "startInquiry",
        "completeInquiry",
        "reopenInquiry",
        "saveInquiryNote",
      ].includes(operation)
    )
      return false;
    if (
      current !== "ORG-09" ||
      !entryAllows("ORG-09") ||
      (ENTRY !== "review" && !desktopSignedIn("org"))
    ) {
      toast("기관 문의 관리 화면에서 처리해 주세요.");
      return true;
    }
    const q = selectedAgencyInquiry();
    if (!q || q.id !== id) {
      toast("처리할 문의를 다시 선택해 주세요.");
      return true;
    }
    const status = inquiryStatus(q.status),
      transitions = {
        startInquiry: ["신규", "처리 중"],
        completeInquiry: ["처리 중", "완료"],
        reopenInquiry: ["완료", "처리 중"],
      };
    if (transitions[operation] && transitions[operation][0] !== status) {
      toast("이미 처리되었거나 현재 상태에서 사용할 수 없는 작업입니다.");
      return true;
    }
    const noteKey = "inquiry-note-" + id;
    const before = clone(state),
      at = timestamp(),
      actor = inquiryHandler(),
      next = transitions[operation]?.[1] || status;
    q.note = Object.hasOwn(d, noteKey)
      ? String(d[noteKey]).trim()
      : q.note || "";
    if (operation !== "saveInquiryNote") {
      q.status = next;
      q.updatedAt = at;
      if (next === "처리 중") {
        q.startedAt ||= at;
        q.handledBy = actor;
        q.completedAt = null;
        q.completedBy = null;
      }
      if (next === "완료") {
        q.completedAt = at;
        q.completedBy = actor;
      }
    } else if (
      q.note !== (before.inquiries.find((item) => item.id === id)?.note || "")
    )
      q.updatedAt = at;
    // Keep the same inquiry visible after a status-specific list would otherwise hide it.
    if (
      operation !== "saveInquiryNote" &&
      state.inquiryFilter &&
      state.inquiryFilter !== "전체"
    )
      state.inquiryFilter = next;
    const index = filteredInquiries().findIndex((item) => item.id === id);
    state.drafts["ORG-09"] ||= {};
    state.drafts["ORG-09"]["inquiry-page"] =
      Math.floor(Math.max(0, index) / ORG_LIST_PAGE_SIZE) + 1;
    state.selectedInquiry = id;
    delete state.drafts["ORG-09"]?.[noteKey];
    if (!save()) {
      state = before;
      render();
      toast("저장하지 못했습니다. 문의 상태를 유지했으니 다시 시도해 주세요.");
      return true;
    }
    render();
    toast(
      operation === "saveInquiryNote"
        ? "상담 메모를 저장했습니다."
        : next + " 상태로 변경했습니다.",
    );
    return true;
  }

  // auth
  const AUTH_ROLES = {
    senior: {
      prefix: "SEN",
      label: "어르신",
      home: "SEN-01",
      login: "SEN-LOGIN",
      settings: "SEN-02",
    },
    org: {
      prefix: "ORG",
      label: "중개기관",
      home: "ORG-01",
      login: "ORG-LOGIN",
      join: "ORG-JOIN",
      terms: "ORG-TERMS",
      settings: "ORG-SETTINGS",
    },
    business: {
      prefix: "BUS",
      label: "민간 수요처",
      home: "BUS-01",
      login: "BUS-LOGIN",
      join: "BUS-JOIN",
      terms: "BUS-TERMS",
      settings: "BUS-SETTINGS",
    },
  };
  function authRole(id) {
    return id.startsWith("SEN-")
      ? "senior"
      : id.startsWith("ORG-")
        ? "org"
        : id.startsWith("BUS-")
          ? "business"
          : "desktop";
  }
  function normalizedPhone(value) {
    return String(value || "").replace(/\D/g, "");
  }
  function authStep(role, step) {
    return `<div class="stepper">${["기본정보", "약관 동의"].map((t, i) => `<span class="${i === step ? "on" : ""}">${i + 1}. ${t}</span>`).join("")}</div>`;
  }
  function termsText(role) {
    const name = AUTH_ROLES[role].label;
    return `<details class="terms-detail"><summary>${name} 서비스 이용약관 보기</summary><p>${role === "senior" ? "본인의 경험·희망조건을 작성하고 일자리를 살펴볼 수 있습니다. 관심 등록은 지원이나 배치 확정과 구분됩니다." : role === "org" ? "소속 기관의 상담·선발·배정 지원 업무를 위해 서비스를 이용합니다. 담당자는 인력과 일자리 정보를 관리하고 배정 제안을 보냅니다." : "공개에 동의한 업무 프로필을 열람하고 고용 문의를 남길 수 있습니다. 기관에서 실제 고용 연계를 안내합니다."}</p></details><details class="terms-detail"><summary>개인정보 수집·이용 내용 보기</summary><p>${role === "senior" ? "이름과 인증 연락처는 계정 관리에 이용합니다. 프로필은 본인과 담당 기관이 확인합니다. 업무 정보의 외부 공개는 별도 동의를 받습니다." : role === "org" ? "소속 기관, 담당자 이름과 인증 연락처는 기관 회원가입 및 계정 관리에 이용합니다." : "기업·기관명, 담당자 이름과 인증 연락처는 계정 관리 및 고용 문의 연결에 이용합니다."}</p></details>`;
  }
  function accountTerms(role) {
    const consent = state.accountConsents?.[role];
    return box(
      `<h3>${AUTH_ROLES[role].label} 약관·동의</h3>` +
        row(
          "필수 동의",
          badge(consent?.terms ? "동의 완료" : "동의 내역 확인"),
        ) +
        termsText(role) +
        check(
          "[선택] 서비스 소식·혜택 수신",
          "marketing",
          !!consent?.marketing,
        ) +
        actions(action("선택 동의 저장", "auth-save-consents", "primary")),
    );
  }
  function authFrame(id, c) {
    const role = authRole(id),
      label = AUTH_ROLES[role]?.label || "중개기관·민간 수요처";
    return `<div class="screen desktop auth-desktop" data-screen="${id}">${desktopChrome(id)}<header class="auth-header"><span class="brand">JOB담</span><small>${label} 서비스</small></header><div class="auth-layout"><aside class="auth-aside"><div class="eyebrow">JOBDAM / ${role === "business" ? "BUSINESS" : role === "org" ? "PARTNER" : "WORKSPACE"}</div><h2>${role === "business" ? "경험 있는 인재와<br>새로운 가능성을." : "중개기관"}</h2>${role === "org" ? "" : `<p>${role === "business" ? "필요한 업무를 함께 할 인재를 살펴보고 중개기관과 고용을 연결하세요." : "경험과 수행조건을 이해하고 기관의 상담·배치 판단을 지원합니다."}</p><div class="auth-aside-steps"><span>01　${role === "business" ? "공개 인재 탐색" : "프로필 정보 확인"}</span><span>02　${role === "business" ? "업무 역량 살펴보기" : "일자리 조건 비교"}</span><span>03　${role === "business" ? "기관에 고용 문의" : "배정 제안 보내기"}</span></div>`}</aside><div class="screen-body">${c}</div></div></div>`;
  }

  function orgChallenge(id = current) {
    const key = ["ORG-JOIN", "ORG-TERMS"].includes(id) ? "join" : "login";
    state.orgChallenges ||= {};
    return (state.orgChallenges[key] ||= {
      phone: "",
      sentAt: 0,
      verified: false,
      failures: 0,
    });
  }
  function resetOrgChallenge(id, clearPhone = false) {
    const a = orgChallenge(id);
    Object.assign(a, { sentAt: 0, verified: false, failures: 0 });
    const draft = (state.drafts[id] ||= {});
    delete draft.otp;
    if (clearPhone) {
      a.phone = "";
      delete draft.phone;
    }
  }
  function enterOrgScreen(id, from, initial = false) {
    if (ENTRY !== "org") return business?.enterScreen(id, from, initial);
    if (id === "ORG-LOGIN" && (initial || from !== id)) {
      resetOrgChallenge(id, true);
      state.drafts[id] = {};
    }
    if (id === "ORG-JOIN" && (initial || from !== id)) {
      const resume = initial ? state.orgJoinResume : from === "ORG-TERMS";
      if (!resume) {
        resetOrgChallenge(id, true);
        state.drafts[id] = {};
        state.drafts["ORG-TERMS"] = {};
      }
      if (initial) delete state.orgJoinResume;
      else state.orgJoinResume = resume;
    }
    if (id === "ORG-TERMS" && initial) state.drafts[id] = {};
  }

  function invalidateOrgCode(text) {
    const a = orgChallenge();
    a.sentAt = 0;
    a.verified = false;
    delete state.drafts[current]?.otp;
    render();
    authError(text);
    save();
  }
  function historyLabel(key) {
    const [group, field, detail] = key.split(".");
    if (group === "values") return fieldByKey(field)?.label || field;
    if (group === "meta")
      return (
        (fieldByKey(field)?.label || field) +
        " · " +
        ({ source: "정보 출처", selfStatus: "본인 확인", at: "확인 시각" }[
          detail
        ] || detail)
      );
    if (group === "agency")
      return (
        {
          applicationStatus: "현재 신청 상태",
          applicationRecorded: "신청 상태 확인",
          eligibility: "공식 참여 자격",
          eligibilityRecorded: "참여 자격 확인",
          selection: "공식 선발 결과",
          selectionRecorded: "선발 결과 확인",
          selectionScore: "공식 선발 점수",
          tieRank: "동점 처리 순번",
          details: ADMIN_FIELDS[Number(detail)] || "행정정보",
          matchPaused: "배정 보류",
        }[field] || "행정·선발 · " + field
      );
    if (group === "documents") return "제출서류";
    if (group === "commuteEstimates") return "통근 경로";
    return key === "initialSaved" ? "프로필 저장 확인" : key;
  }
  function syncLocalSenior() {
    if (ENTRY !== "org" || !options.storage) return false;
    try {
      const raw = options.storage.getItem(SENIOR_STORAGE_KEY);
      if (!raw) return false;
      bindMatchingWithdrawalAccounts();
      return syncCommittedSenior(
        state,
        JSON.parse(raw),
        newProfile,
        historyLabel,
      );
    } catch {
      return false;
    }
  }
  function authenticationFields(id) {
    const a = orgChallenge(id),
      d = state.drafts[id] || {};
    if (a.verified && id === "ORG-JOIN")
      return box(
        badge("본인 인증 완료") +
          row("휴대전화", esc(a.phone)) +
          action("다른 번호로 인증", "auth-change-phone", "quiet"),
        "soft",
      );
    return `<div class="auth-methods">${field("휴대전화 번호", "phone", d.phone || a.phone, "tel")}${action(a.sentAt ? "인증번호 다시 받기" : "인증번호 받기", "auth-send-code", a.sentAt ? "" : "primary")}${a.sentAt ? field("인증번호 6자리", "otp") + '<small data-auth-timer="org">3분 이내에 입력해 주세요.</small>' + actions(action(id === "ORG-JOIN" ? "본인 인증 확인" : "로그인하기", "auth-verify-code", "primary")) : ""}<p class="error" role="alert" id="auth-error"></p></div>`;
  }
  function authContent(id) {
    const d = state.drafts[id] || {},
      joined = state.drafts["ORG-JOIN"] || {};
    if (id === "ORG-LOGIN")
      return (
        intro(
          "중개기관 로그인",
          "담당 시니어와 일자리 연결을 한곳에서 관리하세요.",
        ) +
        authenticationFields(id) +
        actions(go("아직 계정이 없으신가요? 회원가입", "ORG-JOIN", "primary"))
      );
    if (id === "ORG-JOIN")
      return (
        intro(
          "중개기관 회원가입",
          "중개기관 계정에 필요한 기본정보를 입력해 주세요.",
        ) +
        authStep("org", 0) +
        badge("중개기관 계정") +
        field("소속 기관명 (필수)", "organization", d.organization || "") +
        field("담당자 이름 (필수)", "name", d.name || "") +
        authenticationFields(id) +
        field("업무 이메일 (선택)", "email", d.email || "", "email") +
        actions(
          action("다음 · 약관 확인", "auth-join-next", "primary"),
          go("로그인으로 돌아가기", "ORG-LOGIN", "quiet"),
        )
      );
    if (id === "ORG-TERMS")
      return (
        intro(
          "중개기관 약관 동의",
          "필수 항목을 확인하면 가입을 마칠 수 있습니다.",
        ) +
        authStep("org", 1) +
        box(
          check("[필수] 중개기관 서비스 이용약관에 동의합니다", "terms") +
            check("[필수] 개인정보 수집·이용에 동의합니다", "privacy") +
            termsText("org"),
        ) +
        box(
          check("[선택] 서비스 소식·혜택 안내를 받겠습니다", "marketing") +
            "<small>선택 항목에 동의하지 않아도 서비스를 이용할 수 있어요.</small>",
        ) +
        actions(
          action("동의하고 가입 완료", "auth-complete", "primary"),
          go("이전 · 기본정보 수정", "ORG-JOIN", "quiet"),
        )
      );
    return (
      intro(
        "중개기관 계정·동의 설정",
        "계정 정보와 서비스 이용 동의를 관리합니다.",
      ) +
      '<div class="split"><section>' +
      box(
        "<h3>계정 정보</h3>" +
          row("계정 유형", "중개기관") +
          row("소속 기관", esc(joined.organization || "대전중구시니어클럽")) +
          row("담당자", esc(joined.name || "이담당")),
      ) +
      actions(
        go("서비스 홈", "ORG-01"),
        action("로그아웃", "auth-logout", "quiet"),
      ) +
      "</section><section>" +
      accountTerms("org") +
      "</section></div>"
    );
  }
  function handleAuth(name, d) {
    const a = orgChallenge();
    if (name === "auth-send-code") {
      const phone = normalizedPhone(d.phone);
      if (!/^01[016789]\d{7,8}$/.test(phone)) {
        authError("휴대전화 번호를 확인해 주세요.");
        return true;
      }
      if (a.sentAt && Date.now() - a.sentAt < 60000) {
        authError("인증번호는 60초 뒤 다시 받을 수 있습니다.");
        return true;
      }
      Object.assign(a, {
        phone,
        sentAt: Date.now(),
        verified: false,
        failures: 0,
      });
      render();
      toast("인증번호를 입력해 주세요.");
    } else if (name === "auth-verify-code") {
      if (a.failures >= 5)
        invalidateOrgCode(
          "5회 실패하여 인증번호가 무효화되었습니다. 다시 받아주세요.",
        );
      else if (!a.sentAt || Date.now() - a.sentAt > 180000)
        invalidateOrgCode("인증번호가 만료되었습니다. 다시 받아주세요.");
      else if (normalizedPhone(d.phone) !== a.phone)
        authError("인증번호를 받은 휴대전화 번호를 입력해 주세요.");
      else if (d.otp !== "123456") {
        a.failures++;
        if (a.failures >= 5)
          invalidateOrgCode(
            "5회 실패하여 인증번호가 무효화되었습니다. 다시 받아주세요.",
          );
        else authError(`인증번호가 맞지 않아요. (${a.failures}/5회)`);
      } else {
        a.verified = true;
        delete state.drafts[current]?.otp;
        if (current === "ORG-JOIN") {
          render();
          toast("본인 인증을 확인했습니다. 기본정보 입력을 이어가세요.");
        } else if (state.accountConsents.org?.terms) {
          Object.assign(authSession("org"), {
            phone: a.phone,
            verified: true,
            signedIn: true,
          });
          navigate("ORG-01", true);
        } else navigate("ORG-JOIN", true);
      }
    } else if (name === "auth-change-phone") {
      a.verified = false;
      a.sentAt = 0;
      render();
    } else if (name === "auth-join-next") {
      if (!d.organization?.trim() || !d.name?.trim())
        toast("소속 기관명과 담당자 이름을 입력해 주세요.");
      else if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email))
        toast("업무 이메일을 확인해 주세요.");
      else if (!a.verified) toast("휴대전화 본인 인증을 완료해 주세요.");
      else navigate("ORG-TERMS");
    } else if (name === "auth-complete") {
      if (
        !a.verified ||
        !state.drafts["ORG-JOIN"]?.organization?.trim() ||
        !state.drafts["ORG-JOIN"]?.name?.trim()
      ) {
        toast("기본정보 입력과 본인 인증을 먼저 완료해 주세요.");
        navigate("ORG-JOIN");
      } else if (!d.terms || !d.privacy)
        toast("두 가지 필수 약관에 동의해 주세요.");
      else {
        state.accountConsents.org = {
          terms: true,
          privacy: true,
          marketing: !!d.marketing,
        };
        state.consentHistory.push({
          key: "privacy",
          after: "기관 약관·개인정보 동의",
          at: timestamp(),
          source: "본인 직접 동의",
        });
        Object.assign(authSession("org"), {
          phone: a.phone,
          verified: true,
          signedIn: true,
        });
        navigate("ORG-01");
        toast("가입을 완료했습니다.");
      }
    } else if (name === "auth-save-consents") {
      const before = !!state.accountConsents.org?.marketing;
      state.accountConsents.org = {
        ...state.accountConsents.org,
        marketing: !!d.marketing,
      };
      state.consentHistory.push({
        key: "marketing",
        before,
        after: !!d.marketing,
        at: timestamp(),
        source: "본인 직접 변경",
      });
      save();
      render();
      toast("선택 동의를 저장했습니다.");
    } else if (name === "auth-logout") {
      state.authSessions.org = {
        verified: false,
        signedIn: false,
        phone: "",
        sentAt: 0,
        failures: 0,
      };
      navigate("ORG-LOGIN");
      toast("로그아웃했습니다.");
    } else return false;
    save();
    return true;
  }
  function screenContent() {
    if (business) return business.content(current);
    if (current === "ORG-03" && !state.profiles[state.selectedSenior])
      return missing("시니어 정보를 찾을 수 없습니다.", "ORG-02");
    if (
      (current === "ORG-06" || (current === "ORG-05" && state.editJob)) &&
      !state.jobs.some(
        (j) =>
          j.id === (current === "ORG-05" ? state.editJob : state.selectedJob),
      )
    )
      return missing("일자리 정보를 찾을 수 없습니다.", "ORG-04");
    if (current === "ORG-08" && !state.profiles[state.selectedSenior])
      return missing("추천 정보를 찾을 수 없습니다.", "ORG-07");
    if (
      ["ORG-LOGIN", "ORG-JOIN", "ORG-TERMS", "ORG-SETTINGS"].includes(current)
    )
      return authContent(current);
    if (current === "ORG-09") return agencyInquiries();
    return agencyContent(current);
  }
  const missing = (text, id) => intro(text) + go("목록으로", id);
  function render() {
    if (!root) return;
    current = guardScreen(current);
    const html = screenContent();
    if (business) root.innerHTML = business.shell(current, html);
    else if (["ORG-LOGIN", "ORG-JOIN", "ORG-TERMS"].includes(current))
      root.innerHTML = authFrame(current, html);
    else {
      const active =
        current === "ORG-03"
          ? "ORG-02"
          : ["ORG-05", "ORG-06"].includes(current)
            ? "ORG-04"
            : current === "ORG-08"
              ? "ORG-07"
              : current;
      root.innerHTML = `<div class="screen desktop" data-screen="${current}"><aside class="sidebar"><a class="brand" href="/org" data-go="ORG-01">JOB담</a><small>${esc(state.drafts["ORG-JOIN"]?.organization || "대전중구시니어클럽")}</small><nav aria-label="기관 업무 메뉴">${nav.map(([id, label]) => go(label, id, active === id ? "current" : "")).join("")}<hr>${go("계정·동의 설정", "ORG-SETTINGS", current === "ORG-SETTINGS" ? "current" : "quiet")}</nav></aside><section class="workspace-main"><header class="desk-head"><span>기관 업무 공간 / ${titles[current]}</span><span>${esc(state.drafts["ORG-JOIN"]?.name || "이담당")} 실무자</span></header><main class="screen-body" id="org-content">${html}</main></section></div>`;
    }
    root.insertAdjacentHTML(
      "afterbegin",
      '<a class="skip-link" href="#org-content">본문으로 건너뛰기</a>',
    );
    const body = root.querySelector(".screen-body");
    if (body) {
      body.id = "org-content";
      body.tabIndex = -1;
    }
    restoreDrafts();
    root.ownerDocument.title = `${titles[current]} · JOB담 ${ENTRY === "business" ? "민간 수요처" : "기관"}`;
    if (storageFailed)
      toast(
        "저장 공간을 사용할 수 없습니다. 현재 변경은 새로고침하면 사라질 수 있습니다.",
      );
  }
  function dispatch(name, data) {
    data = data || collect();
    refreshState();
    if (data) state.drafts[current] = { ...state.drafts[current], ...data };
    if (current === "ORG-05") {
      state.jobDrafts ||= {};
      state.jobDrafts[state.editJob || "new"] = clone(
        state.drafts[current] || {},
      );
    }
    const d = data || collect();
    const before = clone(state);
    message = "";
    if (business) business.handle(name, d);
    else if (!handleAuth(name, d) && !handleAgency(name, d))
      handleInquiryManagement(name, d);
    if (!save()) {
      state = before;
      render();
      toast(
        "저장하지 못했습니다. 변경 전 상태를 유지했으니 다시 시도해 주세요.",
      );
    }
    return message;
  }
  function onClick(event) {
    const target = event.target.closest("[data-go], [data-action], [data-tab]");
    if (!target || !root.contains(target)) return;
    event.preventDefault();
    if (target.dataset.go) {
      refreshState();
      navigate(target.dataset.go);
    } else if (target.dataset.action) dispatch(target.dataset.action);
    else {
      collect();
      state[target.dataset.tab] = target.dataset.value;
      save();
      render();
      root
        .querySelector(
          `[data-tab="${target.dataset.tab}"][data-value="${target.dataset.value}"]`,
        )
        ?.focus();
    }
  }
  function onChange(event) {
    refreshState();
    collect();
    if (
      current === "ORG-08" &&
      event.target?.name === "match-reason-category"
    ) {
      const draft = state.drafts["ORG-08"] || {};
      if (draft["match-reason-category"] !== "OTHER")
        delete draft["match-reason"];
      save();
      render();
      return;
    }
    save();
  }
  function onInput() {
    refreshState();
    collect();
    save();
  }
  const timer = () => {
    const el = root?.querySelector("[data-auth-timer]");
    if (!el) return;
    const elapsed = Math.floor(
        (Date.now() -
          (el.dataset.authTimer === "business"
            ? authSession("business")
            : orgChallenge()
          ).sentAt) /
          1000,
      ),
      remaining = Math.max(0, 180 - elapsed);
    if (!remaining) {
      if (el.dataset.authTimer === "business") {
        business.invalidateCode("인증번호가 만료되었습니다. 다시 받아주세요.");
        save();
      } else invalidateOrgCode("인증번호가 만료되었습니다. 다시 받아주세요.");
      return;
    }
    el.textContent = remaining
      ? `유효시간 ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")} · ${elapsed < 60 ? `${60 - elapsed}초 후 재발송 가능` : "재발송 가능"}`
      : "인증번호가 만료되었습니다. 다시 받아주세요.";
  };
  function refreshState() {
    if (!options.storage) return;
    try {
      const latest = JSON.parse(
        options.storage.getItem(ORG_STORAGE_KEY) || "null",
      );
      if (
        latest?.version !== 4 ||
        !latest.profiles ||
        !latest.drafts ||
        !Array.isArray(latest.jobs) ||
        !Array.isArray(latest.inquiries) ||
        !Array.isArray(latest.proposals)
      )
        return;
      const keys =
        ENTRY === "business"
          ? ["talent", "inquiryTalent", "inquiryOwner", "inquirySent"]
          : [
              "selectedSenior",
              "selectedJob",
              "selectedMatchJob",
              "editJob",
              "orgTab",
            ];
      const view = Object.fromEntries(keys.map((key) => [key, state[key]]));
      if (!options.profileOnly) restoreAgencyDataset(latest);
      state = { ...state, ...latest, ...view };
    } catch {
      storageFailed = true;
    }
  }
  function onStorage(event) {
    if (event.key === SENIOR_STORAGE_KEY) {
      refreshState();
      if (syncLocalSenior()) save();
      render();
      return;
    }
    if (event.key !== ORG_STORAGE_KEY) return;
    const identity = JSON.stringify(state.authSessions[ENTRY]);
    refreshState();
    if (
      identity === JSON.stringify(state.authSessions[ENTRY]) &&
      root?.contains(root.ownerDocument.activeElement) &&
      root.ownerDocument.activeElement.matches("input,select,textarea")
    )
      return;
    const scroll = root?.querySelector(".screen-body")?.scrollTop || 0;
    render();
    const body = root?.querySelector(".screen-body");
    if (body) body.scrollTop = scroll;
  }
  state = initialState();
  try {
    const stored =
      options.savedState ||
      JSON.parse(options.storage?.getItem(ORG_STORAGE_KEY) || "null");
    if (
      stored?.version === 4 &&
      Array.isArray(stored.jobs) &&
      stored.profiles &&
      stored.drafts &&
      Array.isArray(stored.proposals) &&
      Array.isArray(stored.inquiries)
    )
      state = { ...state, ...stored };
  } catch {
    storageFailed = true;
  }
  if (!options.profileOnly) {
    if (
      state.agencyDatasetVersion !== AGENCY_DATASET_VERSION &&
      options.storage?.getItem(ORG_STORAGE_KEY)
    ) {
      try {
        options.storage.setItem(
          ORG_STORAGE_KEY + ":before-20261127",
          options.storage.getItem(ORG_STORAGE_KEY),
        );
      } catch {
        storageFailed = true;
      }
    }
    restoreAgencyDataset(state);
  }
  migrateAgencyReviewState(state);
  migrateWorkflowState(state);
  migrateInquiryState(state);
  state.jobDrafts ||= state.drafts["ORG-05"]
    ? { [state.editJob || "new"]: clone(state.drafts["ORG-05"]) }
    : {};
  if (ENTRY === "business")
    business = createBusinessScreens({
      getState: () => state,
      current: () => current,
      esc,
      go,
      action,
      box,
      badge,
      notice,
      actions,
      field,
      area,
      check,
      row,
      intro,
      termsText,
      authStep,
      authFrame,
      toast,
      navigate,
      authError,
      render,
    });
  current =
    resolvePath(
      options.path || (ENTRY === "business" ? "/business" : "/org"),
    ) || "ORG-01";
  current = guardScreen(current);
  enterOrgScreen(current, null, true);
  if (syncLocalSenior() || ENTRY === "org" || ENTRY === "business") save();
  root?.ownerDocument.defaultView?.addEventListener("storage", onStorage);
  root?.addEventListener("click", onClick);
  root?.addEventListener("change", onChange);
  root?.addEventListener("input", onInput);
  const interval = root ? setInterval(timer, 1000) : null;
  render();
  return {
    updatePath(path) {
      collect();
      const resolved = resolvePath(path);
      const next = resolved ? guardScreen(resolved) : null;
      if (!next) {
        current = "ORG-01";
        render();
        return;
      }
      if (next !== current) {
        enterOrgScreen(next, current);
        save();
      }
      current = next;
      render();
      root?.querySelector(".screen-body")?.scrollTo(0, 0);
    },
    getState: () => state,
    dispatch,
    renderToString: screenContent,
    profileProgress: () => profileProgress(selfProfile()),
    requiredQuestionKeys: () =>
      PROFILE_FIELDS.filter(
        (f) => f.required && !f.automatic && f.type !== "consent",
      ).map((f) => f.key),
    show(id) {
      current = id;
      render();
    },
    dispose() {
      root?.ownerDocument.defaultView?.removeEventListener(
        "storage",
        onStorage,
      );
      if (interval) clearInterval(interval);
      clearTimeout(toastTimeout);
      root?.removeEventListener("click", onClick);
      root?.removeEventListener("change", onChange);
      root?.removeEventListener("input", onInput);
      if (root) root.innerHTML = "";
    },
  };
}
