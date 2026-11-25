// Audit committed data only. Drafts and navigation state are intentionally excluded.
const copy = (value) =>
  value === undefined ? "" : JSON.parse(JSON.stringify(value));
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function leaves(value, prefix = "", result = {}) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value))
      leaves(v, prefix ? prefix + "." + k : k, result);
  } else result[prefix] = value;
  return result;
}
export function diffFields(
  before,
  after,
  {
    source = "본인 직접 입력",
    labels = {},
    at = new Date().toISOString(),
  } = {},
) {
  const a = leaves(before),
    b = leaves(after),
    changes = [];
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)]))
    if (!equal(a[key], b[key]))
      changes.push({
        id: globalThis.crypto.randomUUID(),
        key,
        label: labels[key] || key,
        before: copy(a[key]),
        after: copy(b[key]),
        source,
        at,
      });
  return changes;
}
export function seniorCommitted(data) {
  return {
    answers: data.answers || {},
    phone: data.phone || "",
    experiences: data.experiences || [],
    publicFields: data.publicFields || [],
    marketing: !!data.marketing,
    aiConsent: !!data.aiConsent,
    termsAt: data.termsAt || "",
    privacyAt: data.privacyAt || "",
  };
}
export function recordSeniorChanges(before, after, labels = {}) {
  return [
    ...(before.profileHistory || []),
    ...diffFields(seniorCommitted(before), seniorCommitted(after), { labels }),
  ];
}
export function profileSnapshot(profiles) {
  return Object.fromEntries(
    Object.entries(profiles).map(([id, p]) => [
      id,
      {
        values: copy(p.values),
        meta: copy(p.meta),
        documents: copy(p.documents),
        agency: copy(p.agency),
        commuteEstimates: copy(p.commuteEstimates || {}),
        initialSaved: !!p.initialSaved,
      },
    ]),
  );
}
export function auditProfiles(before, profiles, label) {
  for (const [id, p] of Object.entries(profiles)) {
    if (!before[id]) continue;
    const changes = diffFields(before[id], profileSnapshot({ [id]: p })[id], {
      source: "기관 업무 공간",
    });
    p.history ||= [];
    for (const h of changes) {
      const key = h.key.startsWith("values.") ? h.key.slice(7) : h.key;
      // Importing the same committed senior change must not duplicate its original audit record.
      if (
        (() => {
          const old = p.history.findLast((old) => old.key === key);
          return (
            old && equal(old.before, h.before) && equal(old.after, h.after)
          );
        })()
      )
        continue;
      p.history.push({ ...h, key, label: label(h.key) });
    }
  }
}
export const PUBLIC_PROFILE_FIELDS = [
  "경력·경험 요약",
  "업무 역량",
  "희망 근무조건",
];
export function publicProfileShared(data) {
  if (typeof data.publicShared === "boolean") return data.publicShared;
  return PUBLIC_PROFILE_FIELDS.every((field) =>
    data.publicFields?.includes(field),
  );
}
export const SENIOR_STORAGE_KEY = "jobdam:demo:senior-webapp:v1";
export const SENIOR_FIELDS = {
  name: "name",
  phone: "phone",
  birth_date: "birthday",
  address: "address",
  emergency_contact: "emergency",
  education_level: "education",
  household_type: "household",
  program_type: "program",
  has_prior_participation: "previous",
  story_0: "role",
  story_1: "story",
  story_2: "tasks",
  LIFE_EXPERIENCE: "experience",
  regions: "regions",
  WORK_DAYS: "days",
  WORK_SLOTS: "times",
  WORK_DAYS_PER_WEEK: "weeklyDays",
  WORK_HOURS_PER_WEEK: "weeklyHours",
  available_from: "startDate",
  PREFERRED_TASKS: "preferred",
  AVOIDED_TASKS: "avoided",
  COMMUTE_MAX_TIME: "commute",
  COMMUTE_MODES: "transport",
  COMMUTE_CONSTRAINT: "commuteLimited",
  WALK_DURATION: "walking",
  WALK_STAIRS: "movement0",
  WALK_SLOPE: "movement1",
  POSTURE_STANDING: "posture0",
  POSTURE_STANDING_DURATION: "duration0",
  POSTURE_SITTING: "posture1",
  POSTURE_SITTING_DURATION: "duration1",
  POSTURE_BENDING: "posture2",
  POSTURE_BENDING_DURATION: "duration2",
  CARRY_WEIGHT: "weight",
  CARRY_REPEAT: "carrying",
  HAND_GENERAL: "hands0",
  HAND_FINE: "hands1",
  HAND_REPEAT: "hands2",
  VISION_CHECK: "vision",
  COMM_SERVICE_EXPERIENCE: "communication",
  COLLAB_EXPERIENCE: "teamwork",
  OFFICE_SKILL_LEVEL: "office",
  RECORD_TASKS: "records",
  DIGITAL_TOOLS: "tools",
  ENV_SUPPORT: "support",
};
export function syncCommittedSenior(state, data, createProfile, label) {
  if (!data?.answers || !data.interviewSaved || !data.answers.name)
    return false;
  const id = "S-SELF",
    p = (state.profiles[id] ||= createProfile(id));
  const values = {};
  for (const [k, v] of Object.entries(data.answers))
    values[SENIOR_FIELDS[k] || k] = copy(v);
  values.phone = data.phone || data.answers.phone || "";
  values.privacy = !!(data.privacyAt || data.termsAt);
  if (data.experiences) values.experiences = copy(data.experiences);
  const history = (data.profileHistory || []).map((h) => {
    const raw = h.key.startsWith("answers.") ? h.key.slice(8) : h.key;
    const key = SENIOR_FIELDS[raw] || raw;
    return {
      ...h,
      key,
      label: h.label === h.key ? label("values." + key) : h.label,
      source: "어르신 앱 · 본인 저장",
    };
  });
  const shared = publicProfileShared(data);
  const publicationChanged =
    state.consent !== !!shared ||
    !equal(state.publish, {
      career: !!shared,
      skills: !!shared,
      wishes: !!shared,
    });
  state.consent = !!shared;
  state.publish = { career: !!shared, skills: !!shared, wishes: !!shared };
  const changed =
    publicationChanged ||
    !equal(p.values, values) ||
    !p.initialSaved ||
    history.some((h) => !p.history.some((old) => old.id === h.id));
  if (!changed) return false;
  p.values = values;
  p.initialSaved = true;
  p.meta = Object.fromEntries(
    Object.keys(values).map((k) => [
      k,
      { source: "어르신 앱 · 본인 저장", selfStatus: "확인 완료" },
    ]),
  );
  for (const h of history)
    if (!p.history.some((old) => old.id === h.id)) p.history.push(h);
  return true;
}
