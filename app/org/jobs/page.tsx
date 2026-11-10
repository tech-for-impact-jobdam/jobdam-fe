import type { Metadata } from "next";
import { orgJobs } from "@/features/org-jobs/data";
import { MatchingReviewButton } from "@/features/org-jobs/matching-review-button";
import { JobTable } from "@/features/org-jobs/job-table";
import styles from "@/features/org-jobs/org-jobs.module.css";

export const metadata: Metadata = { title: "일자리풀 | JOB담 기관" };

export default function OrgJobsPage() {
  return (
    <>
      <div className={styles.pageHeading}>
        <div>
          <p className={styles.eyebrow}>일자리 관리</p>
          <h1>일자리풀</h1>
          <p>확보한 업무와 배치 가능한 인원을 확인합니다.</p>
        </div>
        <button className={styles.primaryButton} disabled>
          새 일자리 등록 · 준비 중
        </button>
      </div>
      <section className={styles.stats} aria-label="일자리 현황">
        <div>
          <span>확보한 일자리</span>
          <strong>
            {orgJobs.length}
            <small>개</small>
          </strong>
        </div>
        <div>
          <span>배치 가능 인원</span>
          <strong>
            {orgJobs.reduce((total, job) => total + job.capacity, 0)}
            <small>명</small>
          </strong>
        </div>
        <div>
          <span>조건 보완 필요</span>
          <strong>
            {orgJobs.filter((job) => job.status === "보완 필요").length}
            <small>개</small>
          </strong>
        </div>
      </section>
      <JobTable />
      <MatchingReviewButton />
      <p className={styles.note}>
        조건 보완이 필요한 일자리는 요구조건을 확인한 후 배치 검토를 진행해
        주세요.
      </p>
    </>
  );
}
