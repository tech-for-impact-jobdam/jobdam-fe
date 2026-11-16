import { answered, profileQuestions, type Answers } from "./questions.ts";
export function completion(
  answers: Answers,
  _termsAt: string | null,
  verified = false,
) {
  const required = profileQuestions.filter((question) => question.required);
  const total = required.length;
  const completed = required.filter((question) =>
    answered(answers[question.code]),
  ).length;
  return {
    completed,
    total,
    percent: total ? Math.floor((completed / total) * 100) : 100,
    institutionPending: !verified,
  };
}
export function canAccept(status: string | undefined, checked: boolean) {
  return status === "PENDING" && checked;
}
