"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./jobs.module.css";
export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="시니어 메뉴" className={styles.bottomNav}>
      {[
        { href: "/senior/home", name: "홈", icon: "home" },
        { href: "/senior/profile", name: "내 정보", icon: "profile" },
        { href: "/senior/jobs", name: "일자리", icon: "jobs" },
      ].map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={path.startsWith(item.href) ? "page" : undefined}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {item.icon === "home" ? (
              <>
                <path d="M3 10l9-7 9 7" />
                <path d="M5 9v12h5v-7h4v7h5V9" />
              </>
            ) : item.icon === "profile" ? (
              <>
                <circle cx="12" cy="7" r="4" />
                <path d="M4 21v-2a8 8 0 0116 0v2z" />
              </>
            ) : (
              <>
                <rect x="3" y="7" width="18" height="14" rx="2" />
                <path d="M8 7V4h8v3M3 12a22 22 0 0018 0M12 12v3" />
              </>
            )}
          </svg>
          <span>{item.name}</span>
        </Link>
      ))}
    </nav>
  );
}
