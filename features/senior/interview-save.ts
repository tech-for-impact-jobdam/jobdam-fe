import type { SeniorData } from "./store";
import type { Answers } from "./questions";
export function interviewCommit(
  data: SeniorData,
  answers: Answers,
  shared: boolean,
): Partial<SeniorData> {
  return {
    answers,
    draft: null,
    draftStep: 0,
    draftQueue: undefined,
    interviewSaved: true,
    publicShared: shared,
    publicFields: shared
      ? ["경력·경험 요약", "업무 역량", "희망 근무조건"]
      : [],
    consentHistory: [
      ...(data.consentHistory ?? []),
      {
        subject: "프로필 공개 범위",
        value: shared ? "공개 동의" : "비공개",
        at: new Date().toISOString(),
        version: data.consentVersion,
      },
    ],
  };
}
