import type { OrgJob } from "./data";

export const categories = [
  "노인공익활동사업",
  "노인역량활용사업",
  "공동체사업단",
];
export const formKeys = [
  "title",
  "category",
  "region",
  "schedule",
  "totalCapacity",
  "assignedCount",
  "tasks",
  "officialEligibility",
  "requiredConditions",
  "support",
  "preferences",
  "compensation",
] as const;
export type JobFormValues = Record<(typeof formKeys)[number], string>;
export type FormErrors = Partial<Record<keyof JobFormValues, string>>;

export function initialValues(job?: OrgJob): JobFormValues {
  return {
    title: job?.title ?? "",
    category: job?.category ?? categories[0],
    region: job?.region ?? "",
    schedule: job?.schedule ?? "",
    totalCapacity: job ? String(job.totalCapacity) : "0",
    assignedCount: job ? String(job.assignedCount) : "0",
    tasks: job?.tasks.join("\n") ?? "",
    officialEligibility: job?.officialEligibility ?? "",
    requiredConditions: job?.requiredConditions ?? "",
    support: job?.support ?? "",
    preferences: job?.preferences.join("\n") ?? "",
    compensation: job?.compensation ?? "",
  };
}

export function validate(values: JobFormValues): FormErrors {
  const errors: FormErrors = {};
  for (const field of ["title", "region", "schedule", "tasks"] as const) {
    if (!values[field].trim()) errors[field] = "필수 항목을 입력해 주세요.";
  }
  if (!categories.includes(values.category))
    errors.category = "사업 유형을 선택해 주세요.";
  const total = Number(values.totalCapacity);
  const assigned = Number(values.assignedCount);
  if (!values.totalCapacity.trim() || !Number.isSafeInteger(total) || total < 1)
    errors.totalCapacity = "총 정원은 1 이상의 정수로 입력해 주세요.";
  if (
    !values.assignedCount.trim() ||
    !Number.isSafeInteger(assigned) ||
    assigned < 0
  )
    errors.assignedCount = "기배치 인원은 0 이상의 정수로 입력해 주세요.";
  else if (!errors.totalCapacity && assigned > total)
    errors.assignedCount = "기배치 인원은 총 정원을 넘을 수 없습니다.";
  return errors;
}

export function toJob(values: JobFormValues, id: string): OrgJob {
  if (Object.keys(validate(values)).length)
    throw new Error("입력 내용을 확인해 주세요.");
  const clean = Object.fromEntries(
    formKeys.map((key) => [key, values[key].trim()]),
  ) as JobFormValues;
  const lines = (value: string) =>
    value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  const tasks = lines(clean.tasks);
  const missing =
    !clean.officialEligibility ||
    !clean.requiredConditions ||
    clean.support === "확인 필요";
  return {
    id,
    title: clean.title,
    category: clean.category,
    region: clean.region,
    schedule: clean.schedule,
    totalCapacity: Number(clean.totalCapacity),
    assignedCount: Number(clean.assignedCount),
    capacity: Number(clean.totalCapacity) - Number(clean.assignedCount),
    tasks,
    taskSummary: tasks.join(" · "),
    summary: tasks.join(" · "),
    conditions: lines(clean.requiredConditions),
    requiredConditions: clean.requiredConditions,
    officialEligibility: clean.officialEligibility,
    preferences: lines(clean.preferences),
    support: clean.support,
    compensation: clean.compensation,
    status: missing ? "보완 필요" : "조건 확인 완료",
    missing: missing
      ? "공식 사업 참여 자격·직무 필수조건 및 근무 지원 내용을 확인해 주세요."
      : undefined,
  };
}
