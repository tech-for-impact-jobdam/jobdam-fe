"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./jobs.module.css";
export function BottomNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="시니어 메뉴"
      className={`sd-bottom-nav ${styles.bottomNav}`}
    >
      {[
        { href: "/senior/home", name: "홈" },
        { href: "/senior/profile", name: "내 정보" },
        { href: "/senior/jobs", name: "일자리" },
      ].map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="sd-button"
          aria-current={path.startsWith(item.href) ? "page" : undefined}
        >
          <span>{item.name}</span>
        </Link>
      ))}
    </nav>
  );
}
