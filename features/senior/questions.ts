import { createAgencyWorkspace } from "../org-workspace/workspace-engine.mjs";
import { SENIOR_FIELDS } from "../org-workspace/profile-history.mjs";
export type Answer = string | string[];
export type Answers = Record<string, Answer>;
export type Question = {
  code: string;
  label: string;
  title?: string;
  type:
    | "text"
    | "date"
    | "tel"
    | "textarea"
    | "multi"
    | "single"
    | "intro"
    | "story";
  options?: string[];
  required?: boolean;
  followup?: string;
};
export const initialQuestions: Question[] = [
  {
    code: "name",
    label: "성명",
    title: "성함이 어떻게 되세요?",
    type: "text",
    required: true,
  },
  {
    code: "story",
    label: "경험 이야기",
    title: "지금까지 해오셨던 일에 대해 여쭤볼게요.",
    type: "story",
  },
  {
    code: "LIFE_EXPERIENCE",
    label: "경험해 보신 일에 모두 체크해 주세요.",
    type: "multi",
    options: [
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
  },
  {
    code: "regions",
    label: "희망 근무지역",
    type: "multi",
    options: [
      "대전 중구",
      "대전 동구",
      "대전 서구",
      "대전 유성구",
      "대전 대덕구",
      "상관없음",
    ],
    required: true,
  },
  {
    code: "WORK_DAYS",
    label: "가능한 요일",
    type: "multi",
    options: ["월", "화", "수", "목", "금", "토", "일", "상관없음"],
    required: true,
  },
  {
    code: "WORK_SLOTS",
    label: "가능한 시간대",
    type: "multi",
    options: ["오전", "오후", "저녁", "상관없음"],
    required: true,
  },
  {
    code: "WORK_DAYS_PER_WEEK",
    label: "주당 가능한 근무 일수",
    type: "single",
    options: ["1~2일", "3~4일", "5일 이상"],
  },
  {
    code: "WORK_HOURS_PER_WEEK",
    label: "주당 가능한 근무 시간",
    type: "single",
    options: ["10시간 이내", "10~20시간", "20시간 초과"],
  },
  { code: "available_from", label: "시작 가능일", type: "date" },
  {
    code: "PREFERRED_TASKS",
    label: "선호하는 작업",
    type: "multi",
    options: [
      "돌봄",
      "교육",
      "안내",
      "급식 보조",
      "환경정비",
      "제작",
      "배송",
      "상관없음",
    ],
    required: true,
  },
  {
    code: "AVOIDED_TASKS",
    label: "피하고 싶은 작업",
    type: "multi",
    options: [
      "장거리 이동",
      "무거운 운반",
      "반복 손 작업",
      "대인응대",
      "야외활동",
      "없음",
    ],
    required: true,
  },
];
export const storyQuestions = [
  "예전에 어떤 일을 하셨나요?\n맡으셨던 역할도 말씀해 주세요.",
  "집이나 동네에서는 어떤 일을 해오셨나요?",
  "직접 맡아 하신 일은 무엇인가요? 생활 속에서 하신 일도 좋아요.",
];
const single = (
  code: string,
  label: string,
  options: string[],
  followup?: string,
): Question => ({ code, label, type: "single", options, followup });
const yes = (code: string, label: string, followup?: string) =>
  single(code, label, ["예", "아니오"], followup);
export const basicQuestions: Question[] = [
  initialQuestions[0],
  { code: "phone", label: "연락처", type: "tel", required: true },
  { code: "birth_date", label: "생년월일", type: "date", required: true },
  {
    code: "address",
    label: "주소 (시·구·동·상세주소)",
    type: "text",
    required: true,
  },
  { code: "emergency_contact", label: "비상연락처·관계", type: "text" },
  single("education_level", "최종학력", [
    "초졸 이하",
    "중졸",
    "고졸",
    "전문대졸",
    "대졸",
    "대학원 이상",
  ]),
  single("household_type", "세대구성", [
    "노인 독신",
    "노인 부부",
    "경제력 없는 가족과 동거",
    "경제력 있는 가족과 동거",
    "기타",
  ]),
  {
    ...single("program_type", "참여 희망 사업유형", [
      "노인공익활동사업",
      "노인역량활용사업",
      "공동체사업단",
    ]),
    required: true,
  },
  yes(
    "has_prior_participation",
    "이전 노인일자리 참여 경험",
    "참여한 사업명·기간",
  ),
];
export const workQuestions: Question[] = [
  single("COMMUTE_MAX_TIME", "최대 통근 시간", [
    "15분 이내",
    "30분 이내",
    "1시간 이내",
  ]),
  {
    code: "COMMUTE_MODES",
    label: "가능한 이동 수단",
    type: "multi",
    options: ["도보", "대중교통", "자가용", "기타"],
  },
  yes("COMMUTE_CONSTRAINT", "통근에 어려움이 있나요?", "어떤 어려움이 있나요?"),
  single("WALK_DURATION", "쉬지 않고 걷기 편한 시간", [
    "10분 이내",
    "10~30분",
    "30분 이상",
  ]),
  yes("WALK_STAIRS", "계단 이동이 가능한가요?"),
  yes("WALK_SLOPE", "경사로 이동이 가능한가요?"),
  ...[
    ["STANDING", "서기"],
    ["SITTING", "앉기"],
    ["BENDING", "허리 굽힘"],
  ].flatMap(([code, label]) => [
    yes(`POSTURE_${code}`, `${label} 자세로 작업할 수 있나요?`),
    single(`POSTURE_${code}_DURATION`, `${label} 자세를 유지할 수 있는 시간`, [
      "10분 이내",
      "10~30분",
      "30분 이상",
    ]),
  ]),
  single("CARRY_WEIGHT", "운반 가능한 물품 무게", [
    "운반 어려움",
    "3kg 이하",
    "3~5kg",
    "5kg 초과",
  ]),
  yes("CARRY_REPEAT", "반복해서 물건을 옮길 수 있나요?"),
  ...[
    ["HAND_GENERAL", "일반적인 손 사용이 가능한가요?"],
    ["HAND_FINE", "정교한 손동작이 가능한가요?"],
    ["HAND_REPEAT", "반복적인 손 사용이 가능한가요?"],
    ["VISION_CHECK", "작은 글씨·물품을 확인할 수 있나요? (안경 사용 가능)"],
  ].map(([code, label]) =>
    single(code, label, ["아니다", "보통이다", "그렇다"]),
  ),
  yes(
    "COMM_SERVICE_EXPERIENCE",
    "방문객을 안내하거나 응대한 경험이 있나요?",
    "어떤 일을 하셨나요?",
  ),
  yes(
    "COLLAB_EXPERIENCE",
    "다른 사람과 함께 일한 경험이 있나요?",
    "어떤 일을 하셨나요?",
  ),
  single(
    "OFFICE_SKILL_LEVEL",
    "컴퓨터로 문서를 쓰거나 정보를 찾을 수 있나요?",
    ["아니다", "보통이다", "그렇다"],
  ),
  {
    code: "RECORD_TASKS",
    label: "가능한 기록·확인 작업",
    type: "multi",
    options: [
      "지시 이해",
      "문서 확인",
      "수량 확인",
      "활동일지 작성",
      "문서 작성",
      "없음",
    ],
  },
  {
    code: "DIGITAL_TOOLS",
    label: "사용할 수 있는 도구",
    type: "multi",
    options: [
      "스마트폰",
      "컴퓨터",
      "키오스크",
      "청소·급식도구",
      "재봉도구",
      "기타",
      "없음",
    ],
  },
  {
    code: "ENV_SUPPORT",
    label: "피하거나 조정할 환경·필요한 지원",
    type: "multi",
    options: [
      "야외활동",
      "반복 작업",
      "소음",
      "더위·추위",
      "중간 휴식",
      "업무 조정",
      "기타",
      "없음",
    ],
  },
];
export const preferenceQuestions = initialQuestions.slice(3);
export const experienceQuestions: Question[] = [
  { code: "organization_name", label: "직장·기관명", type: "text" },
  { code: "title", label: "맡았던 일·역할", type: "text" },
  { code: "description", label: "직접 해본 일", type: "textarea" },
  single("period_range", "경험 기간", ["3년 미만", "3~10년", "10년 초과"]),
  { code: "skills", label: "할 수 있는 작업·역량", type: "text" },
  {
    code: "category",
    label: "경험 분야",
    type: "multi",
    options: [
      "돌봄",
      "교육",
      "안내",
      "급식 보조",
      "환경정비",
      "제작",
      "배송",
      "기타",
    ],
  },
  { code: "note", label: "추가로 알려주실 내용", type: "textarea" },
];
export function answered(value: Answer | undefined) {
  return Array.isArray(value) ? value.length > 0 : !!value?.trim();
}
export function toggleOption(current: Answer | undefined, option: string) {
  const values = Array.isArray(current) ? current : [];
  if (values.includes(option)) return values.filter((v) => v !== option);
  if (["없음", "상관없음"].includes(option)) return [option];
  return [...values.filter((v) => !["없음", "상관없음"].includes(v)), option];
}

const requiredKeys = new Set(
  createAgencyWorkspace(null, { profileOnly: true }).requiredQuestionKeys(),
);
for (const q of [...initialQuestions, ...basicQuestions, ...workQuestions]) {
  if (q.type !== "story")
    q.required = requiredKeys.has(
      SENIOR_FIELDS[q.code as keyof typeof SENIOR_FIELDS] || q.code,
    );
}
export function questionVisible(q: Question, answers: Answers) {
  if (
    /^POSTURE_.*_DURATION$/.test(q.code) &&
    answers[q.code.replace(/_DURATION$/, "")] === "아니오"
  )
    return false;
  return true;
}
export const profileQuestions = Array.from(
  new Map(
    [
      ...initialQuestions.filter((q) => q.type !== "story"),
      {
        code: "story_2",
        label: "직접 맡아 하신 일",
        type: "story" as const,
        required: true,
      },
      ...basicQuestions,
      ...workQuestions,
    ].map((q) => [q.code, q]),
  ).values(),
);
export function remainingQuestions(answers: Answers) {
  return profileQuestions.filter(
    (q) => questionVisible(q, answers) && !answered(answers[q.code]),
  );
}
