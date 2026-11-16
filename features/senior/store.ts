"use client";
import { useMemo, useSyncExternalStore } from "react";
import type { Answers } from "./questions";
export type HomeState =
  "incomplete" | "ready" | "screening" | "pending" | "confirmed";
export type SeniorData = {
  phone: string;
  answers: Answers;
  draft: Answers | null;
  draftStep: number;
  draftQueue?: number[];
  interviewSaved: boolean;
  experiences: Answers[];
  experienceDraft?: {
    answers: Answers;
    step: number;
    tab: number;
    editId?: number | null;
    tabs?: Record<
      number,
      { answers: Answers; step: number; editId: number | null }
    >;
    documentKind?: string;
  };
  publicFields: string[];
  marketing: boolean;
  aiConsent: boolean;
  termsAt: string | null;
  privacyAt?: string;
  consentVersion?: string;
  consentHistory?: {
    subject: string;
    value: string;
    at: string;
    version?: string;
  }[];
  homeState: HomeState;
  proposal: {
    jobId: string;
    status: "PENDING" | "ACCEPTED" | "REJECTED";
    reason: string | null;
    respondedAt: string | null;
  } | null;
  history: { action: string; reason: string | null; at: string }[];
};
export const emptyData: SeniorData = {
  phone: "",
  answers: {},
  draft: null,
  draftStep: 0,
  interviewSaved: false,
  experiences: [],
  publicFields: [],
  marketing: false,
  aiConsent: false,
  termsAt: null,
  homeState: "incomplete",
  proposal: null,
  history: [],
};
const key = "jobdam:demo:senior-webapp:v1",
  event = "jobdam:senior-changed";
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(event, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(event, cb);
  };
};
function snapshot() {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "!unavailable";
  }
}
function parse(raw: string): SeniorData {
  if (!raw) return emptyData;
  const data = JSON.parse(raw);
  if (
    !data ||
    typeof data.phone !== "string" ||
    !data.answers ||
    typeof data.answers !== "object" ||
    Array.isArray(data.answers) ||
    !Array.isArray(data.experiences) ||
    !Array.isArray(data.history) ||
    !["incomplete", "ready", "screening", "pending", "confirmed"].includes(
      data.homeState,
    )
  )
    throw Error("Invalid data");
  return { ...emptyData, ...data };
}
export function useSenior() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const parsed = useMemo(() => {
    try {
      return { data: parse(raw), error: "" };
    } catch {
      return {
        data: emptyData,
        error:
          "저장한 정보를 불러오지 못했어요. 브라우저 저장 공간을 확인해 주세요.",
      };
    }
  }, [raw]);
  return {
    ...parsed,
    ready,
    save(change: Partial<SeniorData>) {
      try {
        const data = parse(snapshot());
        localStorage.setItem(key, JSON.stringify({ ...data, ...change }));
        window.dispatchEvent(new Event(event));
        return true;
      } catch {
        return false;
      }
    },
  };
}
// 화면 상태는 서버의 35개 필수 항목 판정을 대체하지 않는다. 준비/심사/배정은 별도 mock 시나리오에서만 설정한다.
export function mockScenario(state: HomeState): Partial<SeniorData> {
  return {
    homeState: state,
    proposal:
      state === "pending" || state === "confirmed"
        ? {
            jobId: "j-001",
            status: state === "confirmed" ? "ACCEPTED" : "PENDING",
            reason: null,
            respondedAt: null,
          }
        : null,
  };
}
