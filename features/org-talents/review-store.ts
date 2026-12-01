"use client";

import { useMemo, useSyncExternalStore } from "react";
import { talents } from "./data";

export type ReviewRecord = {
  id: string;
  talentId: string;
  action: "confirmed" | "needs-review";
  note: string;
  section: string;
  reviewer: string;
  createdAt: string;
};
const key = "jobdam:demo:talent-reviews:v1";
const changeEvent = "jobdam:talent-reviews-changed";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(changeEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(changeEvent, callback);
  };
}
function snapshot() {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "unavailable";
  }
}
function parse(raw: string): ReviewRecord[] {
  if (!raw) return [];
  const value: unknown = JSON.parse(raw);
  if (
    !Array.isArray(value) ||
    !value.every(
      (record) =>
        record &&
        typeof record === "object" &&
        ["id", "talentId", "note", "section", "reviewer", "createdAt"].every(
          (field) => typeof record[field] === "string",
        ) &&
        (record.action === "confirmed" || record.action === "needs-review") &&
        record.note.trim() &&
        Number.isFinite(Date.parse(record.createdAt)),
    )
  )
    throw new Error("Invalid review records");
  return value;
}

export function useTalentReviews() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const result = useMemo(() => {
    try {
      return { records: parse(raw), error: "" };
    } catch {
      return {
        records: [] as ReviewRecord[],
        error:
          "검토 기록을 불러올 수 없습니다. 브라우저 저장 공간과 저장 데이터를 확인해 주세요.",
      };
    }
  }, [raw]);
  const reviewedTalents = useMemo(
    () =>
      talents.map((talent) => {
        const latest = result.records
          .filter((record) => record.talentId === talent.id)
          .at(-1);
        return latest
          ? {
              ...talent,
              verification:
                latest.action === "confirmed"
                  ? ("기관 확인 완료" as const)
                  : ("추가 확인 필요" as const),
            }
          : talent;
      }),
    [result.records],
  );
  return {
    ready,
    ...result,
    talents: reviewedTalents,
    save(
      record: Omit<ReviewRecord, "id" | "createdAt" | "reviewer">,
    ): string | null {
      if (!record.note.trim()) return "검토 메모·수정 근거를 입력해 주세요.";
      try {
        const records = parse(snapshot());
        const next: ReviewRecord = {
          ...record,
          note: record.note.trim(),
          id: crypto.randomUUID(),
          reviewer: "이담당",
          createdAt: new Date().toISOString(),
        };
        localStorage.setItem(key, JSON.stringify([...records, next]));
        window.dispatchEvent(new Event(changeEvent));
        return null;
      } catch {
        return "저장하지 못했습니다. 입력 내용은 유지됩니다. 브라우저 저장 공간을 확인하고 다시 시도해 주세요.";
      }
    },
  };
}
