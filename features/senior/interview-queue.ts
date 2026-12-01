import {
  answered,
  questionVisible,
  type Answers,
  type Question,
} from "./questions.ts";
export type InterviewStep = {
  question: Question;
  stage: number;
  summary?: boolean;
};
export function resumeAnswers(saved: Answers, draft: Answers | null): Answers {
  const merged = { ...saved };
  for (const [code, value] of Object.entries(draft ?? {})) {
    if (!answered(merged[code])) merged[code] = value;
  }
  return merged;
}
export function pendingInterviewSteps(
  steps: InterviewStep[],
  answers: Answers,
  started: boolean,
) {
  const missing = steps.filter(
    (step) =>
      !step.summary &&
      questionVisible(step.question, answers) &&
      step.question.type !== "intro" &&
      !answered(answers[step.question.code]) &&
      (started || step.stage <= 11),
  );
  const required = missing.filter((step) => step.question.required);
  const selected = started && required.length ? required : missing;
  const queue = selected.flatMap((step) =>
    step.question.type === "story"
      ? [
          step,
          ...steps.filter(
            (summary) =>
              summary.summary && summary.question.code === step.question.code,
          ),
        ]
      : [step],
  );
  if (!started && queue.some((step) => step.question.type === "story")) {
    const intro = steps.find((step) => step.question.type === "intro");
    const index = queue.findIndex((step) => step.question.type === "story");
    if (intro) queue.splice(index, 0, intro);
  }
  return queue;
}
