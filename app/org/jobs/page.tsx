import type { Metadata } from "next";
import Link from "next/link";
import { JobStats } from "@/features/org-jobs/job-stats";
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
        <Link className={styles.primaryButton} href="/org/jobs/new">
          새 일자리 등록
        </Link>
      </div>
      <JobStats />
      <JobTable />
      <MatchingReviewButton />
      <p className={styles.note}>
        조건 보완이 필요한 일자리는 요구조건을 확인한 후 배치 검토를 진행해
        주세요.
      </p>
    </>
  );
}
