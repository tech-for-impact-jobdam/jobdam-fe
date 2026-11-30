"use client";
import type { Definition } from "./profile-model";
import { changeAnswerLevel, dependentVisible } from "./profile-model";
import s from "../senior/senior.module.css";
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
  const detail = (item: Definition["items"][number]) =>
    item.hasText &&
    (levels[item.code] ?? 0) > 0 && (
      <label className={s.field}>
        {item.label}에 대해 더 알려주세요.
        <textarea
          maxLength={1000}
          value={notes[item.code] ?? ""}
          onChange={(event) =>
            setNotes((old) => ({ ...old, [item.code]: event.target.value }))
          }
        />
      </label>
    );
  if (question.responseType === "MULTI_CHOICE")
    return (
      <fieldset className={s.field}>
        <legend>
          {questionTitle(question, title)}
          {required ? " (필수)" : ""}
        </legend>
        <div className={s.options}>
          {items.map((item) => (
            <label key={item.code}>
              <input
                type="checkbox"
                checked={levels[item.code] === 1}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setLevels((old) => {
                    const next = { ...old };
                    for (const option of question.items)
                      next[option.code] ??= 0;
                    next[item.code] = checked ? 1 : 0;
                    return next;
                  });
                }}
              />
              {item.label}
            </label>
          ))}
        </div>
        {items
          .filter((item) => item.hasText && (levels[item.code] ?? 0) > 0)
          .map((item) => (
            <div key={item.code}>{detail(item)}</div>
          ))}
      </fieldset>
    );
  return items.map((item) => (
    <fieldset key={item.code} className={s.field}>
      <legend>
        {item.label}
        {required ? " (필수)" : ""}
      </legend>
      <div className={s.options}>
        {(item.options.length
          ? item.options
          : question.responseType === "YES_NO"
            ? [
                { level: 1, label: "예" },
                { level: 0, label: "아니오" },
              ]
            : []
        ).map((option) => (
          <label key={option.level}>
            <input
              type="radio"
              name={item.code}
              checked={levels[item.code] === option.level}
              onChange={() =>
                setLevels((old) =>
                  changeAnswerLevel(item.code, option.level, old),
                )
              }
            />
            {option.label}
          </label>
        ))}
      </div>
      {detail(item)}
    </fieldset>
  ));
}
