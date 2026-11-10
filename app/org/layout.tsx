import Link from "next/link";
import { OrgNavigation } from "@/features/org-workspace/navigation";
import { Suspense } from "react";
import { OrgJobBreadcrumb } from "@/features/org-jobs/breadcrumb";
import styles from "@/features/org-jobs/org-jobs.module.css";

export default function OrgLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.workspace}>
      <a className={styles.skipLink} href="#org-content">
        본문으로 건너뛰기
      </a>
      <aside className={styles.sidebar}>
        <Link href="/org/jobs" className={styles.brand}>
          JOB담
        </Link>
        <div className={styles.organization}>
          <span>중개기관 업무 공간</span>
          <strong>대전중구시니어클럽</strong>
        </div>
        <Suspense
          fallback={
            <nav aria-label="기관 업무 메뉴">
              업무 메뉴를 불러오는 중입니다.
            </nav>
          }
        >
          <OrgNavigation />
        </Suspense>
        <div className={styles.sidebarFooter}>JOB담 · 기관 서비스</div>
      </aside>
      <div className={styles.content}>
        <header className={styles.topbar}>
          <Suspense fallback={<span>기관 업무 공간</span>}>
            <OrgJobBreadcrumb />
          </Suspense>
          <span className={styles.user}>
            <span className={styles.avatar} aria-hidden="true">
              이
            </span>{" "}
            이담당 <span>실무자</span>
          </span>
        </header>
        <main id="org-content" className={styles.main}>
          {children}
        </main>
      </div>
    </div>
  );
}
