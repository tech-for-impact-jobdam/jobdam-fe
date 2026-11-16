"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BottomNav } from "@/features/jobs/bottom-nav";
import s from "./senior.module.css";
export function SeniorShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const simple =
    path === "/senior" ||
    path === "/senior/login" ||
    path === "/senior/interview" ||
    path === "/senior/experience";
  return (
    <div className={s.shell}>
      <header className={s.header}>
        <Link href="/senior">JOB담</Link>
        <span>{path === "/senior" ? "방문 준비" : "나의 JOB담"}</span>
      </header>
      <main className={s.main}>{children}</main>
      {!simple && <BottomNav />}
    </div>
  );
}
