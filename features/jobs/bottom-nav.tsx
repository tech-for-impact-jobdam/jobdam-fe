"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import styles from "./jobs.module.css";

export function BottomNav() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [section, setSection] = useState("");
  const open = (name: string) => {
    setSection(name);
    dialog.current?.showModal();
  };

  return (
    <>
      <nav aria-label="시니어 메뉴" className={styles.bottomNav}>
        <button type="button" onClick={() => open("홈")}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="m3 10 9-7 9 7v10H3Z M9 20v-7h6v7" />
          </svg>
          <span>홈</span>
        </button>
        <button type="button" onClick={() => open("내 프로필")}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <circle cx="12" cy="7" r="4" />
            <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
          </svg>
          <span>내 프로필</span>
        </button>
        <Link href="/senior/jobs" aria-current="page">
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <rect x="3" y="7" width="18" height="14" rx="2" />
            <path d="M8 7V3h8v4 M3 12h18 M10 12v3h4v-3" />
          </svg>
          <span>일자리</span>
        </Link>
      </nav>
      <dialog
        ref={dialog}
        className={styles.menuDialog}
        aria-labelledby="menu-dialog-title"
      >
        <h2 id="menu-dialog-title">{section} 화면을 준비하고 있어요</h2>
        <p>지금은 일자리 살펴보기를 이용하실 수 있어요.</p>
        <Button onClick={() => dialog.current?.close()}>확인</Button>
      </dialog>
    </>
  );
}
