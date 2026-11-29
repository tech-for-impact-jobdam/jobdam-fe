import { profileQuestions, questionVisible, answered } from "./questions.ts";
import { resumeAnswers } from "./interview-queue.ts";
import type { SeniorData } from "./store";

// Senior progress counts interview answers, independently of agency paperwork.
export function completion(
  data: SeniorData,
  _organizationState?: object | null,
) {
  void _organizationState; // Retained for existing callers; agency state does not affect this rate.
  const answers = resumeAnswers(data.answers, data.draft);
  const required = profileQuestions.filter(
    (q) => q.required && questionVisible(q, answers),
  );
  const missing = required.filter((q) => !answered(answers[q.code]));
  const total = required.length;
  const done = total - missing.length;
  return {
    done,
    completed: done,
    total,
    missing,
    complete: missing.length === 0,
    percent: total ? Math.round((done / total) * 100) : 100,
    institutionPending: false,
  };
}
export function canAccept(status: string | undefined, checked: boolean) {
  return status === "PENDING" && checked;
}
