"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { BottomNav } from "@/features/jobs/bottom-nav";
import s from "./senior.module.css";
import { useSenior } from "./store";
import { useSeniorAuth } from "../auth/senior-context";
export function SeniorShell({ children }: { children: React.ReactNode }) {
  const path = usePathname(),
    router = useRouter(),
    store = useSenior();
  const protectedPage = path !== "/senior" && path !== "/senior/login";
  const auth = useSeniorAuth();
  const signedIn =
    auth.mode === "api"
      ? auth.hasSession
      : (store.data.signedIn ?? !!(store.data.phone && store.data.termsAt));
  useEffect(() => {
    if (store.ready && !store.error && protectedPage && !signedIn)
      router.replace("/senior/login");
  }, [store.ready, store.error, protectedPage, signedIn, router]);
  const content = useRef<HTMLElement>(null);
  useEffect(() => {
    content.current?.scrollTo(0, 0);
  }, [path]);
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
      <main ref={content} className={s.contentViewport}>
        <div className={s.main}>
          {protectedPage && store.ready && !signedIn ? (
            <p role="status">로그인 정보를 확인하고 있어요.</p>
          ) : (
            children
          )}
        </div>
      </main>
      {!simple && signedIn && <BottomNav />}
    </div>
  );
}
