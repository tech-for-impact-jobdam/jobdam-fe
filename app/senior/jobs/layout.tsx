import Link from "next/link";
import { BottomNav } from "@/features/jobs/bottom-nav";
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
          JOB담
        </Link>
        <span>나의 JOB담</span>
      </header>
      <main id="jobs-content" className={styles.main}>
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
