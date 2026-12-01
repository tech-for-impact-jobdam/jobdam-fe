"use client";
import { Field } from "../senior/field";
import type { Answers } from "../senior/questions";
import type { Definition } from "./profile-model";
import { changeAnswerLevel, dependentVisible } from "./profile-model";
const titles: Record<string, string> = {
  WORK_DAYS: "가능한 요일",
  WORK_SLOTS: "가능한 시간대",
  COMMUTE_MODES: "출퇴근 수단",
  RECORD_TASKS: "확인·기록할 수 있는 작업",
  DIGITAL_TOOLS: "사용할 수 있는 기기·도구",
  ENV_SUPPORT: "피하거나 조정해야 할 환경",
  PREFERRED_TASKS: "선호하는 작업",
  AVOIDED_TASKS: "피하고 싶은 작업",
};
export function questionTitle(question: Definition, fallback: string) {
  return (
    titles[question.questionCode] ||
    (question.items.length === 1 ? question.items[0].label : fallback)
  );
}
export function ProfileQuestionFields({
  question,
  title,
  required,
  levels,
  notes,
  setLevels,
  setNotes,
}: {
  question: Definition;
  title: string;
  required: boolean;
  levels: Record<string, number | undefined>;
  notes: Record<string, string>;
  setLevels: (
    update: (
      old: Record<string, number | undefined>,
    ) => Record<string, number | undefined>,
  ) => void;
  setNotes: (
    update: (old: Record<string, string>) => Record<string, string>,
  ) => void;
}) {
  const items = question.items.filter((item) =>
    dependentVisible(item.code, levels),
  );
  if (question.responseType === "MULTI_CHOICE") {
    const answers: Answers = {
      [question.questionCode]: items
        .filter((item) => levels[item.code] === 1)
        .map((item) => item.label),
      [question.questionCode + "_note"]: notes[question.questionCode] || "",
    };
    return (
      <>
        <Field
          voiceAvailable={false}
          question={{
            code: question.questionCode,
            label: questionTitle(question, title),
            required,
            type: "multi",
            options: items.map((item) => item.label),
          }}
          answers={answers}
          onChange={(code, value) => {
            if (code.endsWith("_note")) {
              setNotes((old) => ({
                ...old,
                [question.questionCode]: String(value),
              }));
              return;
            }
            setLevels((old) => ({
              ...old,
              ...Object.fromEntries(
                question.items.map((item) => [
                  item.code,
                  Array.isArray(value) && value.includes(item.label) ? 1 : 0,
                ]),
              ),
            }));
          }}
        />
        {items
          .filter((item) => item.hasText && (levels[item.code] ?? 0) > 0)
          .map((item) => (
            <Field
              key={item.code}
              question={{
                code: item.code + "_note",
                label: item.label + "에 대해 더 알려주세요.",
                type: "textarea",
              }}
              answers={{ [item.code + "_note"]: notes[item.code] || "" }}
              onChange={(_, value) =>
                setNotes((old) => ({ ...old, [item.code]: String(value) }))
              }
            />
          ))}
      </>
    );
  }
  return items.map((item) => {
    const options = item.options.length
      ? item.options
      : question.responseType === "YES_NO"
        ? [
            { level: 1, label: "예" },
            { level: 0, label: "아니오" },
          ]
        : question.responseType === "SCALE_3"
          ? [
              { level: 0, label: "아니다" },
              { level: 1, label: "보통이다" },
              { level: 2, label: "그렇다" },
            ]
          : [];
    const selected =
      options.find((option) => option.level === levels[item.code])?.label || "";
    return (
      <Field
        key={item.code}
        question={{
          code: item.code,
          label: item.label,
          type: "single",
          required,
          options: options.map((option) => option.label),
          followup: item.hasText ? "더 알려주세요." : undefined,
        }}
        answers={{
          [item.code]: selected,
          [item.code + "_note"]: notes[item.code] || "",
        }}
        onChange={(code, value) => {
          if (code.endsWith("_note")) {
            setNotes((old) => ({ ...old, [item.code]: String(value) }));
            return;
          }
          const option = options.find((option) => option.label === value);
          setLevels((old) =>
            option
              ? changeAnswerLevel(item.code, option.level, old)
              : { ...old, [item.code]: undefined },
          );
        }}
      />
    );
  });
}
