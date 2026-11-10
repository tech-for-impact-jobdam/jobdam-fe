"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useInterests } from "./use-interests";
import styles from "./jobs.module.css";

export function InterestButton({
  id,
  title,
  detail = false,
}: {
  id: string;
  title: string;
  detail?: boolean;
}) {
  const { ids, toggle } = useInterests();
  const selected = ids.includes(id);
  const [message, setMessage] = useState("");

  return (
    <div className={styles.interestControl}>
      <Button
        variant={detail ? "primary" : "secondary"}
        className={styles.interestButton}
        aria-pressed={selected}
        aria-label={`${title} 관심 ${selected ? "취소" : "등록"}`}
        onClick={() => {
          const saved = toggle(id);
          setMessage(
            saved
              ? selected
                ? "관심 목록에서 뺐어요."
                : "관심 목록에 담았어요."
              : "저장하지 못했어요. 브라우저의 저장 공간 설정을 확인하고 다시 시도해 주세요.",
          );
        }}
      >
        <svg
          aria-hidden="true"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill={selected ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20.8 4.8a5.7 5.7 0 0 0-8.1 0L12 5.5l-.7-.7a5.7 5.7 0 0 0-8.1 8.1L12 21l8.8-8.1a5.7 5.7 0 0 0 0-8.1Z" />
        </svg>
        {selected
          ? "관심 등록 취소"
          : detail
            ? "이 일에 관심 있어요"
            : "관심 있어요"}
      </Button>
      <p role="status" className={styles.feedback}>
        {message}
      </p>
    </div>
  );
}
