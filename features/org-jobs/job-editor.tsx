"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { OrgJob } from "./data";
import {
  categories,
  initialValues,
  toJob,
  validate,
  type FormErrors,
  type JobFormValues,
} from "./editor-model";
import { useJobStore } from "./job-store";
import styles from "./org-jobs.module.css";

export function JobEditor({ id }: { id?: string }) {
  const store = useJobStore();
  if (!store.ready) return <p role="status">입력 내용을 불러오는 중입니다.</p>;
  if (store.error)
    return (
      <p role="alert" className={styles.formError}>
        {store.error}
      </p>
    );
  const job = id ? store.jobs.find((item) => item.id === id) : undefined;
  if (id && !job)
    return (
      <section>
        <h1>일자리를 찾을 수 없습니다</h1>
        <Link href="/org/jobs">목록으로</Link>
      </section>
    );
  const draftKey = id ?? "new";
  return (
    <EditorForm
      key={draftKey}
      job={job}
      draftKey={draftKey}
      draft={store.drafts[draftKey]}
    />
  );
}

function EditorForm({
  job,
  draftKey,
  draft,
}: {
  job?: OrgJob;
  draftKey: string;
  draft?: JobFormValues;
}) {
  const router = useRouter();
  const store = useJobStore();
  const [values, setValues] = useState<JobFormValues>(
    () => draft ?? initialValues(job),
  );
  const [baseline, setBaseline] = useState(() =>
    JSON.stringify(draft ?? initialValues(job)),
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [message, setMessage] = useState(
    draft ? "임시저장한 내용을 불러왔습니다." : "",
  );
  const [saveError, setSaveError] = useState("");
  const dirty = JSON.stringify(values) !== baseline;

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function update(field: keyof JobFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setMessage("");
    setSaveError("");
  }
  function field(name: keyof JobFormValues) {
    return {
      id: `job-${name}`,
      name,
      value: values[name],
      onChange: (
        event: React.ChangeEvent<
          HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
        >,
      ) => update(name, event.target.value),
      "aria-invalid": errors[name] ? (true as const) : undefined,
      "aria-describedby": errors[name] ? `error-${name}` : undefined,
    };
  }
  function error(name: keyof JobFormValues) {
    return errors[name] ? (
      <span id={`error-${name}`} className={styles.fieldError}>
        {errors[name]}
      </span>
    ) : null;
  }
  const remaining = Number(values.totalCapacity) - Number(values.assignedCount);

  return (
    <>
      <div className={styles.pageHeading}>
        <div>
          <p className={styles.eyebrow}>
            일자리 관리 / {job ? "수정" : "신규 등록"}
          </p>
          <h1>일자리 {job ? "수정" : "등록"}</h1>
          <p>확보한 일자리의 실제 업무를 기준으로 입력합니다.</p>
        </div>
      </div>
      <form
        noValidate
        className={styles.editorForm}
        onSubmit={(event) => {
          event.preventDefault();
          const nextErrors = validate(values);
          setErrors(nextErrors);
          setMessage("");
          setSaveError("");
          if (Object.keys(nextErrors).length) {
            document
              .getElementById(`job-${Object.keys(nextErrors)[0]}`)
              ?.focus();
            return;
          }
          const next = toJob(values, job?.id ?? `j-${crypto.randomUUID()}`);
          const failed = store.saveJob(next, draftKey);
          if (failed) {
            setSaveError(failed);
            return;
          }
          setBaseline(JSON.stringify(values));
          router.push(`/org/jobs/${next.id}`);
        }}
      >
        <section className={styles.panel}>
          <div className={styles.sectionHeading}>
            <h2>기본정보·근무조건</h2>
            <p>필수 항목을 입력해 주세요.</p>
          </div>
          <div className={styles.formGrid}>
            <label className={styles.formField}>
              일자리명 (필수)
              <input
                {...field("title")}
                required
                autoComplete="off"
                placeholder="예: 지역관리도우미"
              />
              {error("title")}
            </label>
            <label className={styles.formField}>
              사업 유형
              <select {...field("category")}>
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
              {error("category")}
            </label>
            <label className={styles.formField}>
              근무 지역 (필수)
              <input
                {...field("region")}
                required
                placeholder="예: 대전 중구"
              />
              {error("region")}
            </label>
            <label className={styles.formField}>
              요일·시간 (필수)
              <input
                {...field("schedule")}
                required
                placeholder="예: 월·수·금 09~12시"
              />
              {error("schedule")}
            </label>
            <label className={styles.formField}>
              총 정원 (필수)
              <input
                {...field("totalCapacity")}
                type="number"
                required
                min="1"
                step="1"
                inputMode="numeric"
              />
              {error("totalCapacity")}
            </label>
            <label className={styles.formField}>
              기배치 인원 (필수)
              <input
                {...field("assignedCount")}
                type="number"
                required
                min="0"
                step="1"
                inputMode="numeric"
              />
              {error("assignedCount")}
            </label>
            <p className={styles.capacityHint}>
              배치 가능 인원{" "}
              <strong>
                {Number.isSafeInteger(remaining) &&
                remaining >= 0 &&
                values.totalCapacity &&
                values.assignedCount
                  ? `${remaining}명`
                  : "—"}
              </strong>
            </p>
            <label className={`${styles.formField} ${styles.fullField}`}>
              구체적인 수행 작업 (필수)
              <textarea
                {...field("tasks")}
                required
                rows={4}
                placeholder={"시설 환경정비\n급식 준비·정리"}
              />
              {error("tasks")}
            </label>
            <label className={`${styles.formField} ${styles.fullField}`}>
              활동비·보수 안내
              <input
                {...field("compensation")}
                placeholder="예: 월 29만 원 또는 담당 기관 확인"
              />
            </label>
          </div>
        </section>
        <div className={styles.detailGrid}>
          <section className={styles.panel}>
            <h2>공식 사업 참여 자격</h2>
            <label className={styles.formField}>
              사업별 자격·선발 기준 참조
              <textarea
                {...field("officialEligibility")}
                rows={4}
                placeholder="사업별 공식 참여 자격 및 선발 확인"
              />
            </label>
          </section>
          <section className={styles.panel}>
            <h2>직무 필수조건</h2>
            <label className={styles.formField}>
              업무 수행조건
              <textarea
                {...field("requiredConditions")}
                rows={4}
                placeholder={"서서 작업\n반복적인 손 사용\n청소·급식도구 사용"}
              />
            </label>
            <label className={styles.formField}>
              제공 가능한 근무 지원
              <input
                {...field("support")}
                placeholder="예: 작업 중 휴식 제공"
              />
            </label>
          </section>
          <section className={`${styles.panel} ${styles.widePanel}`}>
            <h2>선호조건</h2>
            <label className={styles.formField}>
              필수 자격과 구분
              <textarea
                {...field("preferences")}
                rows={3}
                placeholder={"급식 보조 경험\n오전 근무 선호"}
              />
            </label>
          </section>
        </div>
        <p className={styles.note}>
          공식 사업 참여 자격·직무 필수조건이 비어 있거나 지원조건이 ‘확인
          필요’이면 ‘보완 필요’로 저장됩니다. 입력 완료 표시는 참여자의 자격
          검증이나 배치 확정을 뜻하지 않습니다.
        </p>
        <div className={styles.formMessages}>
          {Object.values(errors).some(Boolean) && (
            <p role="alert" className={styles.formError}>
              입력 내용을 확인해 주세요.
            </p>
          )}
          {saveError && (
            <p role="alert" className={styles.formError}>
              {saveError}
            </p>
          )}
          <p role="status">{message}</p>
        </div>
        <div className={styles.detailFooter}>
          <button
            type="button"
            className={styles.outlineButton}
            onClick={() => {
              if (
                !dirty ||
                window.confirm(
                  "저장하지 않은 변경사항이 있습니다. 목록으로 이동하시겠습니까?",
                )
              )
                router.push("/org/jobs");
            }}
          >
            목록으로
          </button>
          <div>
            <button
              type="button"
              className={styles.outlineButton}
              onClick={() => {
                const failed = store.saveDraft(draftKey, values);
                setSaveError(failed ?? "");
                if (!failed) {
                  setBaseline(JSON.stringify(values));
                  setMessage(
                    "임시저장했습니다. 다음 방문 시 이어서 작성할 수 있습니다.",
                  );
                }
              }}
            >
              임시저장
            </button>
            <button type="submit" className={styles.primaryButton}>
              {job ? "수정 내용 저장" : "등록 내용 저장"}
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
