import Link from "next/link";
import { notFound } from "next/navigation";
import { orgJobs } from "@/features/org-jobs/data";
import styles from "@/features/org-jobs/org-jobs.module.css";

export function generateStaticParams() {
  return orgJobs.map(({ id }) => ({ id }));
}
export default async function OrgJobDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const job = orgJobs.find((item) => item.id === id);
  if (!job) notFound();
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
                <dd>{job.compensation}</dd>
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
          <p>{job.requiredConditions}</p>
          <p className={styles.support}>지원 가능: {job.support}</p>
        </section>
        <section className={styles.panel}>
          <h2>공식 자격 확인</h2>
          <p>{job.officialEligibility}</p>
        </section>
        <section className={`${styles.panel} ${styles.widePanel}`}>
          <h2>선호조건</h2>
          <div className={styles.chips}>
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
          <button className={styles.outlineButton} disabled>
            요구조건 수정 · 준비 중
          </button>
          <button className={styles.primaryButton} disabled>
            일괄 매칭에 포함 · 준비 중
          </button>
        </div>
      </div>
    </>
  );
}
