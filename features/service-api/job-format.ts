type Schedule = {
  workDays: string[];
  timeSlot?: string | null;
  workStartTime?: string | null;
  workEndTime?: string | null;
};
const names: Record<string, string> = {
  MON: "월",
  TUE: "화",
  WED: "수",
  THU: "목",
  FRI: "금",
  SAT: "토",
  SUN: "일",
  MORNING: "오전",
  AFTERNOON: "오후",
  EVENING: "저녁",
};
export function schedule(job: Schedule) {
  return [
    job.workDays.map((day) => names[day] || day).join("·"),
    job.timeSlot ? names[job.timeSlot] || job.timeSlot : "",
    [job.workStartTime?.slice(0, 5), job.workEndTime?.slice(0, 5)]
      .filter(Boolean)
      .join("~"),
  ]
    .filter(Boolean)
    .join(" ");
}
