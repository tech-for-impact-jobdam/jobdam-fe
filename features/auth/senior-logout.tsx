"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { logoutSenior } from "./senior-actions";
import { useSeniorAuth } from "./senior-context";
import { emptyData, useSenior } from "../senior/store";
import s from "../senior/senior.module.css";

export function SeniorLogout() {
  const auth = useSeniorAuth(),
    store = useSenior(),
    router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  if (auth.mode !== "api" || !auth.hasSession) return null;
  return (
    <>
      <button
        className={s.secondary}
        disabled={pending}
        onClick={() => {
          setError("");
          startTransition(async () => {
            try {
              const result = await logoutSenior();
              if (!result.ok) {
                setError(result.error.message);
                return;
              }
              store.save({ ...emptyData, signedIn: false });
              router.replace("/senior/login");
              router.refresh();
            } catch {
              setError(
                "로그아웃 결과를 확인하지 못했어요. 다시 시도해 주세요.",
              );
            }
          });
        }}
      >
        {pending ? "로그아웃 중이에요…" : "로그아웃"}
      </button>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
    </>
  );
}
