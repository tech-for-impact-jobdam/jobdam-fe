import type { Job } from "@/features/jobs/data";
export type SeniorJob = Job & {
  workplace: string;
  support: string;
  requirements: { question: string; answer: string }[];
};
const common = {
  region: "대전 중구",
  workplace: "대전 중구 (가상 근무지)",
  compensation: "담당 기관 확인",
  capacity: 1,
  support: "담당 기관과 확인",
  conditions: [],
  requirements: [],
};
const templates: SeniorJob[] = [
  {
    ...common,
    id: "j-001",
    title: "지역관리도우미",
    category: "노인공익활동사업",
    summary: "시설 환경정비 · 급식 준비·정리",
    schedule: "월·수·금 오전 09~12시",
    compensation: "월 29만 원",
    tasks: ["시설 환경정비", "급식 준비·정리"],
    conditions: [
      "반복적인 손 사용이 가능한가요? · 그렇다",
      "서기 자세로 작업할 수 있나요? · 예",
    ],
    support: "중간 휴식 제공",
    requirements: [
      { question: "반복적인 손 사용이 가능한가요?", answer: "그렇다" },
      { question: "서기 자세로 작업할 수 있나요?", answer: "예" },
    ],
  },
  {
    ...common,
    id: "j-004",
    title: "시니어금융지원도우미",
    category: "노인공익활동사업",
    summary: "방문객 안내 · 금융기관 업무 보조",
    schedule: "월·수·금 오전 09~12시",
    compensation: "기관 확인",
    support: "직무 교육 제공",
    requirements: [
      {
        question: "작은 글씨·물품을 확인할 수 있나요? (안경 사용 가능)",
        answer: "그렇다",
      },
    ],
    tasks: ["방문객 안내", "금융기관 업무 보조"],
    conditions: [],
  },
  {
    ...common,
    id: "j-003",
    title: "폐현수막재활용제작",
    category: "노인공익활동사업",
    summary: "재단·재봉 · 생활용품 제작",
    schedule: "월·수·금 오전 09~12시",
    tasks: ["재단·재봉", "생활용품 제작"],
    conditions: [],
    support: "작업 중 휴식",
    requirements: [
      { question: "정교한 손동작이 가능한가요?", answer: "그렇다" },
      { question: "반복적인 손 사용이 가능한가요?", answer: "그렇다" },
      {
        question: "작은 글씨·물품을 확인할 수 있나요? (안경 사용 가능)",
        answer: "그렇다",
      },
    ],
  },
  {
    ...common,
    id: "j-002",
    title: "찾아가는 다례교실",
    category: "노인역량활용사업",
    summary: "아동 대상 전통예절·다례 체험 진행",
    schedule: "화·목 오후",
    tasks: ["아동 대상 전통예절 교육", "다례 체험 진행"],
    conditions: ["아이들과 소통하며 체험을 안내해요."],
  },
  {
    ...common,
    id: "j-005",
    title: "노노케어 (실버헬퍼)",
    category: "노인공익활동사업",
    summary: "어르신 안부 확인·말벗 · 정서적 지원",
    schedule: "화·목 오후",
    tasks: ["어르신 안부 확인·말벗", "정서적 지원"],
    conditions: ["다른 어르신의 이야기를 듣고 소통해요."],
  },
  {
    ...common,
    id: "j-006",
    title: "ESG자원순환활동",
    category: "노인공익활동사업",
    summary: "종이팩·폐건전지 수거 · 협력처 소통·교환물품 전달",
    schedule: "월·수·금 오전",
    tasks: ["종이팩·폐건전지 수거", "협력처 소통·교환물품 전달"],
    conditions: ["물품 운반과 이동 범위를 기관과 확인해요."],
  },
  {
    ...common,
    id: "j-007",
    title: "시니어택배",
    category: "공동체사업단",
    summary: "아파트단지 내 택배 분류·운반·배송 · 배송지 확인",
    schedule: "월·수·금 오후",
    tasks: ["아파트단지 내 택배 분류·운반·배송", "배송지 확인"],
    conditions: ["운반 가능한 무게와 이동 범위를 확인해요."],
  },
];

// Same 25 district postings (750 places) as the current wireframe demo.
export const seniorJobs: SeniorJob[] = Array.from(
  { length: 25 },
  (_, index) => {
    const template = templates[[0, 1, 2, 0, 1][index % 5]];
    return {
      ...template,
      id: `j-${String(index + 1).padStart(3, "0")}`,
      title: `${template.title} · ${index + 1}권역`,
      capacity: 30,
    };
  },
);
