"use client";
import { useTalentReviews } from "./review-store";
import styles from "@/features/org-jobs/org-jobs.module.css";
export function TalentStats() {
  const { talents, ready, error } = useTalentReviews();
  if (!ready) return <p role="status">현황을 불러오는 중입니다.</p>;
  if (error) return null;
  return (
    <section className={styles.stats} aria-label="담당 시니어 현황">
      <div>
        <span>담당 시니어</span>
        <strong>
          {talents.length}
          <small>명</small>
        </strong>
      </div>
      <div>
        <span>공식 선발 완료</span>
        <strong>
          {talents.filter((talent) => talent.selection === "선발 완료").length}
          <small>명</small>
        </strong>
      </div>
      <div>
        <span>추가 확인 필요</span>
        <strong>
          {
            talents.filter((talent) => talent.verification === "추가 확인 필요")
              .length
          }
          <small>명</small>
        </strong>
      </div>
    </section>
  );
}
