"use client";
import type { Answer, Answers, Question } from "./questions";
import { toggleOption } from "./questions";
import { AnswerDetail } from "./answer-detail";
import s from "./senior.module.css";
export function Field({
  question: q,
  answers,
  onChange,
  clearable = true,
  voiceAvailable = true,
}: {
  question: Question;
  clearable?: boolean;
  voiceAvailable?: boolean;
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
          className={`${s.options} ${!(q.type === "single" && q.options?.length === 3) && q.options?.every((option) => option.length <= 8) ? s.compactOptions : ""}`}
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
        {["PREFERRED_TASKS", "AVOIDED_TASKS"].includes(q.code) &&
          Array.isArray(value) &&
          value.length > 0 && (
            <AnswerDetail
              key={q.code}
              avoided={q.code === "AVOIDED_TASKS"}
              voiceAvailable={voiceAvailable}
              value={String(answers[q.code + "_note"] ?? "")}
              onChange={(value) => onChange(q.code + "_note", value)}
            />
          )}
        {q.type === "single" && !q.required && clearable && (
          <button
            type="button"
            className={`${s.textButton} ${s.clearSelection}`}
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
      {q.code === "available_from" ? (
        <span className={`${s.dateField} ${!value ? s.dateEmpty : ""}`}>
          {!value && (
            <span className={s.datePlaceholder}>
              {new Intl.DateTimeFormat("ko-KR", {
                timeZone: "Asia/Seoul",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
              }).format(new Date())}
            </span>
          )}
          <input
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            aria-label="시작 가능일"
            value={String(value ?? "")}
            onChange={(e) => {
              if (
                q.type !== "date" ||
                !e.target.value ||
                e.target.validity.valid
              )
                onChange(q.code, e.target.value);
            }}
          />
        </span>
      ) : q.type === "textarea" ? (
        <textarea
          value={String(value ?? "")}
          onChange={(e) => {
            if (q.type !== "date" || !e.target.value || e.target.validity.valid)
              onChange(q.code, e.target.value);
          }}
        />
      ) : (
        <input
          type={q.type}
          min={q.type === "date" ? "0001-01-01" : undefined}
          max={
            q.type === "date"
              ? q.code === "birth_date"
                ? new Intl.DateTimeFormat("en-CA", {
                    timeZone: "Asia/Seoul",
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                  }).format(new Date())
                : "9999-12-31"
              : undefined
          }
          value={String(value ?? "")}
          readOnly={q.code === "phone"}
          autoComplete={q.code === "name" ? "name" : undefined}
          onChange={(e) => {
            if (q.type !== "date" || !e.target.value || e.target.validity.valid)
              onChange(q.code, e.target.value);
          }}
        />
      )}
    </label>
  );
}
