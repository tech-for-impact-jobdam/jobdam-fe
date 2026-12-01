export type Job = {
  id: string;
  title: string;
  category: string;
  summary: string;
  region: string;
  schedule: string;
  compensation: string;
  capacity: number;
  tasks: string[];
  conditions: string[];
};

// 시연용 데이터. 실제 일자리 공고가 아닙니다.
export const jobs: Job[] = [
  {
    id: "j-001",
    title: "지역관리도우미",
    category: "노인공익활동사업",
    summary: "공간을 깨끗하게 가꾸고 급식 준비를 도와요.",
    region: "대전 중구",
    schedule: "월·수·금 오전 9시–12시",
    compensation: "월 29만 원",
    capacity: 2,
    tasks: [
      "시설 안팎을 정리해요",
      "급식 준비와 배식을 도와요",
      "사용한 도구를 정리해요",
    ],
    conditions: [
      "서서 일하거나 이동하는 작업이 있어요",
      "손을 반복해서 사용하는 일이 있어요",
      "작업 중 휴식 가능 여부를 담당자와 확인해요",
    ],
  },
  {
    id: "j-002",
    title: "찾아가는 다례교실",
    category: "노인역량활용사업",
    summary: "아이들과 차 예절을 배우고 체험활동을 함께해요.",
    region: "대전 중구",
    schedule: "화·목 오후 1시–4시",
    compensation: "담당 기관 확인",
    capacity: 1,
    tasks: [
      "차 예절 체험을 준비해요",
      "아이들에게 활동 방법을 안내해요",
      "체험 도구를 정리해요",
    ],
    conditions: [
      "아이들과 이야기를 나누는 일이 있어요",
      "체험 도구를 사용하는 작업이 있어요",
      "교육 경험과 필요한 준비를 담당자와 확인해요",
    ],
  },
  {
    id: "j-003",
    title: "재활용 생활용품 제작",
    category: "공동체사업단",
    summary: "재활용 원단으로 장바구니 등 생활용품을 만들어요.",
    region: "대전 중구",
    schedule: "월·수·금 오후 1시–4시",
    compensation: "담당 기관 확인",
    capacity: 1,
    tasks: [
      "원단을 분류하고 재단해요",
      "재봉 작업을 함께해요",
      "완성된 물품을 확인해요",
    ],
    conditions: [
      "손을 반복해서 사용하는 일이 있어요",
      "작은 부분을 눈으로 확인하는 일이 있어요",
      "재봉 경험과 작업 자세를 담당자와 확인해요",
    ],
  },
];
