"use client";
import { useJobStore } from "./job-store";
import styles from "./org-jobs.module.css";
export function JobStats() {
  const { jobs: orgJobs, ready, error } = useJobStore();
  if (!ready) return <p role="status">현황을 불러오는 중입니다.</p>;
  if (error) return null;
  return (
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
  );
}
