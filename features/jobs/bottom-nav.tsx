"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./jobs.module.css";
export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="시니어 메뉴" className={styles.bottomNav}>
      {[
        { href: "/senior/home", name: "홈", icon: "⌂" },
        { href: "/senior/profile", name: "내 정보", icon: "♙" },
        { href: "/senior/jobs", name: "일자리", icon: "▤" },
      ].map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={path.startsWith(item.href) ? "page" : undefined}
        >
          <span aria-hidden="true" style={{ fontSize: 26, lineHeight: 1 }}>
            {item.icon}
          </span>
          <span>{item.name}</span>
        </Link>
      ))}
    </nav>
  );
}
