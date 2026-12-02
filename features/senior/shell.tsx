"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BottomNav } from "@/features/jobs/bottom-nav";
import s from "./senior.module.css";
import { useSenior } from "./store";
import { checkSeniorSession } from "../auth/senior-actions";
import { useSeniorAuth } from "../auth/senior-context";
export function SeniorShell({
  children,
  displayName = "",
}: {
  children: React.ReactNode;
  displayName?: string;
}) {
  const path = usePathname(),
    router = useRouter(),
    store = useSenior();
  const protectedPage = path !== "/senior" && path !== "/senior/login";
  const auth = useSeniorAuth();
  const [sessionCheck, setSessionCheck] = useState<{
    path: string;
    valid: boolean;
    error: string | null;
  }>({ path: "", valid: true, error: null });
  const sessionError =
    auth.sessionError ||
    (sessionCheck.path === path ? sessionCheck.error : null);
  const sessionValid =
    auth.hasSession && !(sessionCheck.path === path && !sessionCheck.valid);
  // Layouts survive client navigation: validate again when opening another protected page.
  useEffect(() => {
    if (
      auth.mode !== "api" ||
      !protectedPage ||
      !auth.hasSession ||
      auth.sessionError
    )
      return;
    let active = true;
    checkSeniorSession()
      .then((result) => {
        if (active)
          setSessionCheck({
            path,
            valid: result.ok && result.data,
            error: result.ok ? null : result.error.message,
          });
      })
      .catch(() => {
        if (active)
          setSessionCheck({
            path,
            valid: false,
            error: "로그인 상태를 확인하지 못했어요. 다시 시도해 주세요.",
          });
      });
    return () => {
      active = false;
    };
  }, [auth.mode, auth.hasSession, auth.sessionError, path, protectedPage]);
  const signedIn =
    auth.mode === "api"
      ? sessionValid
      : (store.data.signedIn ?? !!(store.data.phone && store.data.termsAt));
  useEffect(() => {
    if (
      store.ready &&
      !store.error &&
      protectedPage &&
      !signedIn &&
      !sessionError
    )
      router.replace("/senior/login");
  }, [store.ready, store.error, protectedPage, signedIn, router, sessionError]);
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
    <div className={`sd-scope ${s.shell}`}>
      <header className={s.header}>
        <Link href="/senior">JOB담</Link>
        <span>
          {signedIn
            ? `${(auth.mode === "api" ? displayName : store.data.answers.name) || "회원"}님`
            : path === "/senior"
              ? "방문 준비"
              : "나의 JOB담"}
        </span>
      </header>
      <main ref={content} className={s.contentViewport}>
        <div className={s.main}>
          {protectedPage && store.ready && (!signedIn || sessionError) ? (
            sessionError ? (
              <p role="alert">
                {sessionError}{" "}
                <button onClick={() => window.location.reload()}>
                  다시 확인
                </button>
              </p>
            ) : (
              <p role="status">로그인 정보를 확인하고 있어요.</p>
            )
          ) : (
            children
          )}
        </div>
      </main>
      {!simple && signedIn && <BottomNav />}
    </div>
  );
}
