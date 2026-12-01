"use client";
import { Field } from "../senior/field";
import s from "../senior/senior.module.css";
import { label } from "./client";
export type InputSchema = {
  type: string;
  enum?: Array<string | null>;
  nullable?: boolean;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  pattern?: string;
};
export const profileTitles: Record<string, string> = {
  ELEMENTARY: "초졸 이하",
  MIDDLE: "중졸",
  HIGH: "고졸",
  COLLEGE: "전문대졸",
  UNIVERSITY: "대졸",
  GRADUATE: "대학원 이상",
  ALONE: "노인 독신",
  COUPLE: "노인 부부",
  WITH_DEPENDENT_FAMILY: "경제력 없는 가족과 동거",
  WITH_EARNING_FAMILY: "경제력 있는 가족과 동거",
  OTHER: "기타",
  PREF_TASK_CARE: "돌봄·안부 확인",
  PREF_TASK_EDUCATION: "교육·학습 지원",
  PREF_TASK_GUIDE: "안내·접수",
  PREF_TASK_MEAL: "급식·조리",
  PREF_TASK_CLEANING: "청소·환경정비",
  PREF_TASK_CRAFT: "제작·수공예",
  PREF_TASK_DELIVERY: "배달·운반",
  CAREER: "직장 경력",
  LIFE: "생활 경험",
  EDUCATION: "교육",
  LICENSE: "자격·면허",
  UNDER_3Y: "3년 미만",
  "3_TO_10Y": "3~10년",
  OVER_10Y: "10년 초과",
};
export function ContractInput({
  name,
  title,
  schema,
  value,
  onChange,
  required = false,
}: {
  name: string;
  title: string;
  schema: InputSchema;
  value: unknown;
  onChange: (v: string | number | boolean | null) => void;
  required?: boolean;
}) {
  const date = ["birthDate", "availableFrom"].includes(name);
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  if (schema.enum || schema.type === "boolean") {
    const entries = schema.enum
      ? schema.enum
          .filter((entry): entry is string => entry !== null)
          .map((entry) => [entry, profileTitles[entry] || label(entry)])
      : [
          ["true", "예"],
          ["false", "아니오"],
        ];
    const current =
      value === null || value === undefined
        ? ""
        : entries.find(([entry]) => entry === String(value))?.[1] || "";
    return (
      <Field
        question={{
          code: name,
          label: title,
          type: "single",
          required,
          options: entries.map(([, title]) => title),
        }}
        answers={{ [name]: current }}
        onChange={(_, choice) => {
          const entry = entries.find(([, title]) => title === choice)?.[0];
          onChange(
            entry === undefined
              ? null
              : schema.type === "boolean"
                ? entry === "true"
                : entry,
          );
        }}
      />
    );
  }
  return (
    <label className={s.field}>
      <span className={s.fieldHeading}>
        <strong>{title}</strong>
        {required && <span className={s.requiredMark}> 필수</span>}
      </span>
      <input
        name={name}
        type={
          schema.type === "integer"
            ? "number"
            : date
              ? "date"
              : name.toLowerCase().includes("phone")
                ? "tel"
                : "text"
        }
        value={String(value ?? "")}
        required={required}
        maxLength={schema.maxLength}
        min={date ? "1900-01-01" : schema.minimum}
        max={
          date
            ? name === "birthDate"
              ? today
              : "9999-12-31"
            : name === "acquiredYear"
              ? Number(today.slice(0, 4))
              : schema.maximum
        }
        onChange={(e) =>
          onChange(
            e.target.value === ""
              ? null
              : schema.type === "integer"
                ? Number(e.target.value)
                : e.target.value,
          )
        }
      />
    </label>
  );
}
