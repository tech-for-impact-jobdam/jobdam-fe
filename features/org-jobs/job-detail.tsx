"use client";
import Link from "next/link";
import { useJobStore } from "./job-store";
import styles from "./org-jobs.module.css";
export function JobDetail({ id }: { id: string }) {
  const { jobs, ready, error } = useJobStore();
  if (!ready) return <p role="status">일자리 정보를 불러오는 중입니다.</p>;
  if (error)
    return (
      <p role="alert" className={styles.formError}>
        {error}
      </p>
    );
  const job = jobs.find((item) => item.id === id);
  if (!job)
    return (
      <section>
        <h1>일자리를 찾을 수 없습니다</h1>
        <p>일자리 목록에서 다시 확인해 주세요.</p>
        <Link href="/org/jobs">목록으로</Link>
      </section>
    );
  return (
    <>
      <Link href="/org/jobs" className={styles.backLink}>
        ← 일자리 목록
      </Link>
      <div className={styles.pageHeading}>
        <div>
          <p className={styles.eyebrow}>
            확보 일자리 {job.id.toUpperCase()} · 가상 데이터
          </p>
          <h1>{job.title}</h1>
          <p>
            {job.category} · {job.region}
          </p>
        </div>
        <span
          className={
            job.status === "보완 필요" ? styles.warningBadge : styles.goodBadge
          }
        >
          {job.status}
        </span>
      </div>
      {job.missing && (
        <aside className={styles.warning}>
          <strong>요구조건 보완 필요</strong>
          <p>{job.missing}</p>
        </aside>
      )}
      <div className={styles.detailGrid}>
        <section className={`${styles.panel} ${styles.widePanel}`}>
          <h2>업무·근무조건</h2>
          <div className={styles.overview}>
            <div>
              <h3>수행 업무</h3>
              <p>{job.taskSummary}</p>
            </div>
            <dl className={styles.facts}>
              <div>
                <dt>근무지역</dt>
                <dd>{job.region}</dd>
              </div>
              <div>
                <dt>요일·시간</dt>
                <dd>{job.schedule}</dd>
              </div>
              <div>
                <dt>활동비·보수</dt>
                <dd>{job.compensation || "미입력"}</dd>
              </div>
              <div>
                <dt>기배치 / 총 정원</dt>
                <dd>
                  {job.assignedCount}명 / {job.totalCapacity}명
                </dd>
              </div>
            </dl>
          </div>
        </section>
        <section className={styles.panel}>
          <h2>직무 필수조건</h2>
          <p>{job.requiredConditions || "미입력"}</p>
          <p className={styles.support}>
            제공 가능한 근무 지원: {job.support || "미입력"}
          </p>
        </section>
        <section className={styles.panel}>
          <h2>공식 자격 확인</h2>
          <p>{job.officialEligibility || "미입력"}</p>
        </section>
        <section className={`${styles.panel} ${styles.widePanel}`}>
          <h2>선호조건</h2>
          <div className={styles.chips}>
            {!job.preferences.length && <span>미입력</span>}
            {job.preferences.map((preference) => (
              <span key={preference}>{preference}</span>
            ))}
          </div>
        </section>
      </div>
      <div className={styles.detailFooter}>
        <Link href="/org/jobs" className={styles.outlineButton}>
          목록으로
        </Link>
        <div>
          <Link
            className={styles.outlineButton}
            href={`/org/jobs/${job.id}/edit`}
          >
            요구조건 수정
          </Link>
          <button className={styles.primaryButton} disabled>
            일괄 매칭에 포함 · 준비 중
          </button>
        </div>
      </div>
    </>
  );
}
