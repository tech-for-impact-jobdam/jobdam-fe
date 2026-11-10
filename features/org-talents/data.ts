export type Talent = {
  id: string;
  name: string;
  region: string;
  selection: "선발 완료" | "대기" | "심사 중";
  verification: "추가 확인 필요" | "기관 확인 완료" | "미검토";
  category: string;
  experience: string;
  tasks: string[];
  schedule: string;
  preferredWork: string;
  avoidedWork: string;
  skills: string[];
  skillSource: string;
  skillReview: string;
  evidence: string;
  conditions: { name: string; response: string; verification: string }[];
  eligibility: string;
  selectionNote: string;
  evidenceRows: {
    item: string;
    source: string;
    self: string;
    agency: string;
  }[];
  publicConsent: boolean;
};

// 실존 인물이나 실제 기관 기록이 아닌 화면 검토용 프로필입니다.
export const talents: Talent[] = [
  {
    id: "s-001",
    name: "김영숙",
    region: "대전 중구",
    selection: "선발 완료",
    verification: "추가 확인 필요",
    category: "노인공익활동사업",
    experience: "급식 보조 3년",
    tasks: ["재료 손질", "배식", "식기·공간 정리"],
    schedule: "월·수·금 오전",
    preferredWork: "급식 보조",
    avoidedWork: "장거리 운반",
    skills: ["조리 보조", "식기 정리"],
    skillSource: "AI 추출 후보",
    skillReview: "기관 미검토",
    evidence:
      "학교 급식실에서 재료를 손질하고 배식을 도왔어요. 식기와 작업 공간 정리도 맡았어요.",
    conditions: [
      { name: "보행", response: "10~30분", verification: "본인 입력" },
      {
        name: "연속 기립",
        response: "중간 휴식 필요",
        verification: "추가 확인",
      },
      { name: "반복적인 손 사용", response: "가능", verification: "본인 확인" },
      {
        name: "읽기·기록",
        response: "출근부 작성 가능",
        verification: "기관 확인",
      },
      {
        name: "필요한 근무 지원",
        response: "1시간 작업 후 휴식",
        verification: "미검토",
      },
    ],
    eligibility: "충족",
    selectionNote: "공식 사업 참여 자격 및 선발 결과 기관 확인 예시",
    publicConsent: false,
    evidenceRows: [
      {
        item: "급식 보조 경험",
        source: "인터뷰·본인 입력",
        self: "완료",
        agency: "미검토",
      },
      { item: "자격명", source: "OCR·증빙", self: "완료", agency: "확인 중" },
      {
        item: "협업 역량",
        source: "AI 추출 후보",
        self: "미확인",
        agency: "보완 필요",
      },
      {
        item: "주민등록 서류",
        source: "제출서류",
        self: "해당 없음",
        agency: "제출 대기",
      },
    ],
  },
  {
    id: "s-002",
    name: "박정호",
    region: "대전 중구",
    selection: "선발 완료",
    verification: "기관 확인 완료",
    category: "노인역량활용사업",
    experience: "시설 안내 5년",
    tasks: ["방문객 안내", "접수 보조", "공간 점검"],
    schedule: "평일 오전",
    preferredWork: "시설 안내·방문객 응대",
    avoidedWork: "없음",
    skills: ["대인응대", "접수 안내"],
    skillSource: "본인 입력",
    skillReview: "기관 확인",
    evidence:
      "방문객에게 시설 위치와 이용 방법을 안내하고 접수 업무를 도왔습니다.",
    conditions: [
      { name: "보행", response: "30분 이상", verification: "기관 확인" },
      { name: "연속 기립", response: "가능", verification: "기관 확인" },
      {
        name: "읽기·기록",
        response: "접수 내용 기록 가능",
        verification: "기관 확인",
      },
      {
        name: "필요한 근무 지원",
        response: "추가 요청 없음",
        verification: "본인 확인",
      },
    ],
    eligibility: "충족",
    selectionNote: "공식 사업 참여 자격 및 선발 결과 기관 확인 예시",
    publicConsent: true,
    evidenceRows: [
      {
        item: "시설 안내 경험",
        source: "인터뷰·본인 입력",
        self: "완료",
        agency: "확인 완료",
      },
      {
        item: "접수·응대 역량",
        source: "기관 확인",
        self: "완료",
        agency: "확인 완료",
      },
    ],
  },
  {
    id: "s-003",
    name: "이순자",
    region: "대전 중구",
    selection: "선발 완료",
    verification: "추가 확인 필요",
    category: "노인역량활용사업",
    experience: "생활 돌봄·지역 봉사",
    tasks: ["안부 확인", "말벗", "생활 활동 보조"],
    schedule: "화·목 오후",
    preferredWork: "돌봄·복지지원",
    avoidedWork: "무거운 물품 운반",
    skills: ["경청·대화", "생활 돌봄"],
    skillSource: "AI 추출 후보",
    skillReview: "기관 미검토",
    evidence:
      "이웃 어르신들의 안부를 살피고 말벗이 되어 드리는 봉사활동을 했습니다.",
    conditions: [
      { name: "이동", response: "근거리 방문 가능", verification: "본인 확인" },
      {
        name: "대인 의사소통",
        response: "대화·안부 확인 가능",
        verification: "본인 입력",
      },
      {
        name: "물품 운반",
        response: "무거운 물품 운반 기피",
        verification: "추가 확인",
      },
      {
        name: "필요한 근무 지원",
        response: "방문 동선 확인 필요",
        verification: "미검토",
      },
    ],
    eligibility: "충족",
    selectionNote:
      "공식 선발 완료 예시. 실제 방문 동선과 업무 범위 추가 확인 필요",
    publicConsent: false,
    evidenceRows: [
      {
        item: "지역 봉사 경험",
        source: "인터뷰·본인 입력",
        self: "완료",
        agency: "미검토",
      },
      {
        item: "돌봄 역량",
        source: "AI 추출 후보",
        self: "미확인",
        agency: "보완 필요",
      },
    ],
  },
  {
    id: "s-004",
    name: "최민수",
    region: "대전 중구",
    selection: "대기",
    verification: "미검토",
    category: "공동체사업단",
    experience: "생활용품 제작 경험",
    tasks: ["원단 분류", "간단한 재봉", "완성품 정리"],
    schedule: "평일 오전",
    preferredWork: "제조·제작",
    avoidedWork: "미입력",
    skills: ["원단 정리", "재봉 보조"],
    skillSource: "AI 추출 후보",
    skillReview: "기관 미검토",
    evidence: "생활용품을 만들며 원단을 정리하고 간단한 재봉 작업을 했습니다.",
    conditions: [
      {
        name: "반복적인 손 사용",
        response: "추가 확인 필요",
        verification: "미검토",
      },
      {
        name: "시각적 작업",
        response: "추가 확인 필요",
        verification: "미검토",
      },
      { name: "필요한 근무 지원", response: "미입력", verification: "미검토" },
    ],
    eligibility: "확인 필요",
    selectionNote: "대기 상태. 공식 선발 완료 전에는 배치 매칭 대상에서 제외",
    publicConsent: false,
    evidenceRows: [
      {
        item: "제작 경험",
        source: "인터뷰·본인 입력",
        self: "미확인",
        agency: "미검토",
      },
      {
        item: "재봉 보조 역량",
        source: "AI 추출 후보",
        self: "미확인",
        agency: "미검토",
      },
    ],
  },
];
