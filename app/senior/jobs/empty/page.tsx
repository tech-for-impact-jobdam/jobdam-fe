import type { Metadata } from "next";
import { EmptyJobs } from "@/features/jobs/empty-jobs";
import styles from "@/features/jobs/jobs.module.css";

export const metadata: Metadata = {
  title: "일자리 살펴보기 | JOB담",
  robots: { index: false, follow: false },
};

// 데이터가 하나도 없는 상황을 검토하는 경로입니다.
export default function EmptyJobsPreview() {
  return (
    <>
      <div className={styles.intro}>
        <p className={styles.eyebrow}>나에게 맞는 일 찾기</p>
        <h1>어떤 일이 있을까요?</h1>
      </div>
      <EmptyJobs />
    </>
  );
}
