"use client";
import Link from "next/link";
import { useState } from "react";
import { useSenior, mockScenario, type HomeState } from "./store";
import s from "./senior.module.css";
export function Demo() {
  const store = useSenior();
  const [message, setMessage] = useState("");
  return (
    <>
      <h1>로컬 화면 검토</h1>
      <p>
        홈 상태만 바꿔서 확인해요. 작성한 프로필은 유지돼요. 실제 지원·기관 확인
        결과를 변경하지 않아요.
      </p>
      {(
        [
          "incomplete",
          "ready",
          "screening",
          "pending",
          "confirmed",
          "unassigned",
        ] as HomeState[]
      ).map((state, i) => (
        <button
          className={s.secondary}
          disabled={!store.ready}
          key={state}
          onClick={() =>
            setMessage(
              store.save(mockScenario(state))
                ? "상태를 바꿨어요. 홈에서 확인해 주세요."
                : "저장하지 못했어요.",
            )
          }
        >
          {i + 1}.{" "}
          {
            [
              "필수정보 미완성",
              "필수정보 완성 · 추가정보 부족",
              "지원 완료 · 심사 중",
              "배정 완료 · 수락 대기",
              "일자리 확정",
              "이번 회차 미배정",
            ][i]
          }
        </button>
      ))}
      <p role="status">{message}</p>
      <Link className={s.button} href="/senior/home">
        홈에서 확인하기
      </Link>
    </>
  );
}
