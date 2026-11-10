import type { Metadata } from "next";
import { talents } from "@/features/org-talents/data";
import { TalentTable } from "@/features/org-talents/talent-table";
import { TalentMatchingButton } from "@/features/org-talents/talent-matching-button";
import styles from "@/features/org-jobs/org-jobs.module.css";

export const metadata: Metadata = { title: "시니어 인력풀 | JOB담 기관" };
export default function TalentPool() {
  return (
    <>
      <div className={styles.pageHeading}>
        <div>
          <p className={styles.eyebrow}>시니어 관리</p>
          <h1>시니어 인력풀</h1>
          <p>우리 기관 담당 시니어의 경험·희망조건과 확인 상태를 조회합니다.</p>
        </div>
      </div>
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
            {
              talents.filter((talent) => talent.selection === "선발 완료")
                .length
            }
            <small>명</small>
          </strong>
        </div>
        <div>
          <span>추가 확인 필요</span>
          <strong>
            {
              talents.filter(
                (talent) => talent.verification === "추가 확인 필요",
              ).length
            }
            <small>명</small>
          </strong>
        </div>
      </section>
      <TalentTable />
      <TalentMatchingButton />
    </>
  );
}
