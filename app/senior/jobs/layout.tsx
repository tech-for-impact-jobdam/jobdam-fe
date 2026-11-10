import Link from "next/link";
import styles from "@/features/jobs/jobs.module.css";

export default function JobsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#jobs-content">
        본문으로 건너뛰기
      </a>
      <header className={styles.header}>
        <Link href="/senior/jobs" aria-label="JOB담 일자리 목록">
          JOB<span>담</span>
        </Link>
        <span>나의 새로운 일 이야기</span>
      </header>
      <main id="jobs-content" className={styles.main}>
        {children}
      </main>
      <footer className={styles.footer}>
        관심 등록은 참여 신청이 아니에요.
        <br />
        최종 배치는 기관 담당자와 함께 확인해요.
      </footer>
    </div>
  );
}
