"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useInterests } from "./use-interests";
import styles from "./jobs.module.css";

export function InterestButton({ id, title }: { id: string; title: string }) {
  const { ids, toggle } = useInterests();
  const selected = ids.includes(id);
  const [message, setMessage] = useState("");

  return (
    <div>
      <Button
        variant="secondary"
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
        <span aria-hidden="true">{selected ? "♥" : "♡"}</span>{" "}
        {selected ? "관심 등록됨" : "관심 있어요"}
      </Button>
      <p role="status" className={styles.feedback}>
        {message}
      </p>
    </div>
  );
}
