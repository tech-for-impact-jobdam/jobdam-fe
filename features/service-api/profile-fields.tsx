"use client";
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
  ELEMENTARY: "초등학교",
  MIDDLE: "중학교",
  HIGH: "고등학교",
  COLLEGE: "전문대학",
  UNIVERSITY: "대학교",
  GRADUATE: "대학원",
  ALONE: "혼자 살아요",
  COUPLE: "부부만 살아요",
  WITH_DEPENDENT_FAMILY: "부양가족과 살아요",
  WITH_EARNING_FAMILY: "소득이 있는 가족과 살아요",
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
  return (
    <label className={s.field}>
      {title}
      {required ? " (필수)" : ""}
      {schema.enum ? (
        <select
          name={name}
          value={String(value ?? "")}
          required={required}
          onChange={(e) => onChange(e.target.value || null)}
        >
          <option value="">선택해 주세요</option>
          {schema.enum
            .filter((v) => v !== null)
            .map((v) => (
              <option key={v} value={v!}>
                {profileTitles[v!] || label(v!)}
              </option>
            ))}
        </select>
      ) : schema.type === "boolean" ? (
        <select
          name={name}
          value={value === true ? "yes" : value === false ? "no" : ""}
          onChange={(e) =>
            onChange(e.target.value === "" ? null : e.target.value === "yes")
          }
        >
          <option value="">선택해 주세요</option>
          <option value="yes">예</option>
          <option value="no">아니오</option>
        </select>
      ) : (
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
      )}
    </label>
  );
}
