import { jobs } from "@/features/jobs/data";

// 기관 업무 화면 검토용 상태입니다. 실제 선발·배치 결과가 아닙니다.
const requirements: Record<
  string,
  {
    status: "조건 확인 완료" | "보완 필요";
    preferences: string[];
    support: string;
    missing?: string;
  }
> = {
  "j-001": {
    status: "조건 확인 완료",
    preferences: ["급식 보조 경험", "오전 근무 선호"],
    support: "작업 중 휴식 제공",
  },
  "j-002": {
    status: "조건 확인 완료",
    preferences: ["아동 대상 교육·활동 진행 경험", "오후 근무 선호"],
    support: "체험 도구 사용 안내",
  },
  "j-003": {
    status: "보완 필요",
    preferences: ["재봉·제작 경험"],
    support: "확인 필요",
    missing: "작업 자세와 휴식 제공 여부를 보완해야 합니다.",
  },
};

export const orgJobs = jobs.map((job) => ({
  ...job,
  totalCapacity: job.capacity,
  assignedCount: 0,
  ...requirements[job.id],
  officialEligibility: "해당 사업의 공식 참여 자격 충족 및 선발 완료 여부 확인",
}));
