"use client";
import type { Answer, Answers, Question } from "./questions";
import { toggleOption } from "./questions";
import s from "./senior.module.css";
export function Field({
  question: q,
  answers,
  onChange,
}: {
  question: Question;
  answers: Answers;
  onChange: (code: string, value: Answer) => void;
}) {
  const value = answers[q.code];
  const label = (
    <span className={s.fieldHeading}>
      <strong>{q.label}</strong>
      {q.required && <span className={s.requiredMark}> 필수</span>}
    </span>
  );
  if (q.type === "single" || q.type === "multi")
    return (
      <fieldset className={s.field}>
        <legend>{label}</legend>
        <div
          className={`${s.options} ${q.options?.every((option) => option.length <= 8) ? s.compactOptions : ""}`}
        >
          {q.options?.map((option) => (
            <label key={option}>
              <input
                type={q.type === "multi" ? "checkbox" : "radio"}
                name={q.code}
                checked={
                  Array.isArray(value)
                    ? value.includes(option)
                    : value === option
                }
                onChange={() =>
                  onChange(
                    q.code,
                    q.type === "multi" ? toggleOption(value, option) : option,
                  )
                }
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
        {q.type === "single" && !q.required && (
          <button
            type="button"
            className={s.textButton}
            onClick={() => onChange(q.code, "")}
          >
            선택 해제
          </button>
        )}
        {q.followup && value === "예" && (
          <label className={s.field}>
            {q.followup}
            <textarea
              value={String(answers[q.code + "_note"] ?? "")}
              onChange={(e) => onChange(q.code + "_note", e.target.value)}
            />
          </label>
        )}
      </fieldset>
    );
  return (
    <label className={s.field}>
      {label}
      {q.type === "textarea" ? (
        <textarea
          value={String(value ?? "")}
          onChange={(e) => onChange(q.code, e.target.value)}
        />
      ) : (
        <input
          type={q.type}
          value={String(value ?? "")}
          readOnly={q.code === "phone"}
          autoComplete={q.code === "name" ? "name" : undefined}
          onChange={(e) => onChange(q.code, e.target.value)}
        />
      )}
    </label>
  );
}
