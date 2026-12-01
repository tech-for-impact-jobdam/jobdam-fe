"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useSeniorAuth } from "../auth/senior-context";
import {
  profileQuestions,
  experienceQuestions,
  type Answers,
} from "./questions";
import { recordSeniorChanges } from "../org-workspace/profile-history.mjs";
export type HomeState =
  "incomplete" | "ready" | "screening" | "pending" | "confirmed" | "unassigned";
export type SeniorData = {
  signedIn?: boolean;
  profileRegistrationDeadline?: string;
  publicShared?: boolean;
  profileHistory?: {
    id: string;
    key: string;
    label: string;
    before: unknown;
    after: unknown;
    source: string;
    at: string;
  }[];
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
    responseDeadline?: string;
    note?: string;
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
const event = "jobdam:senior-changed";
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(event, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(event, cb);
  };
};
function organizationSnapshot() {
  try {
    return localStorage.getItem("jobdam:demo:org-workspace:v2") ?? "";
  } catch {
    return "";
  }
}
function snapshot(key: string) {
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
    ![
      "incomplete",
      "ready",
      "screening",
      "pending",
      "confirmed",
      "unassigned",
    ].includes(data.homeState)
  )
    throw Error("Invalid data");
  return {
    ...emptyData,
    ...data,
    history: [],
    profileHistory: recordSeniorChanges(data, data),
  };
}
export function useSenior() {
  const api = useSeniorAuth().mode === "api";
  const key = api
    ? "jobdam:api:senior-webapp:v1"
    : "jobdam:demo:senior-webapp:v1";
  const getSnapshot = useCallback(() => snapshot(key), [key]);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => "");
  const organizationRaw = useSyncExternalStore(
    subscribe,
    useCallback(() => (api ? "" : organizationSnapshot()), [api]),
    () => "",
  );
  const organizationState = useMemo(() => {
    try {
      return JSON.parse(organizationRaw || "null");
    } catch {
      return null;
    }
  }, [organizationRaw]);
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
    organizationState,
    ready,
    save(change: Partial<SeniorData>) {
      try {
        const data = parse(snapshot(key));
        const next = { ...data, ...change };
        const labels = Object.fromEntries(
          [...profileQuestions, ...experienceQuestions].map((q) => [
            "answers." + q.code,
            q.label,
          ]),
        );
        Object.assign(labels, {
          "answers.story_0": "예전에 하셨던 일·역할",
          "answers.story_1": "집·동네에서 해온 일과 역할",
          "answers.story_2": "직접 맡아 하신 일",
          experiences: "경력·교육·자격·제출서류",
          phone: "연락처",
          publicFields: "프로필 공개 항목",
          marketing: "서비스 소식 수신",
          aiConsent: "AI 분석 선택 동의",
          privacyAt: "개인정보 이용 동의",
          termsAt: "이용약관 동의",
        });
        next.profileHistory = recordSeniorChanges(data, next, labels);
        localStorage.setItem(key, JSON.stringify(next));
        window.dispatchEvent(new Event(event));
        return true;
      } catch {
        return false;
      }
    },
  };
}
// 로컬 완성도는 실제 서버 판정을 대체하지 않는다. 준비/심사/배정은 별도 mock 시나리오에서만 설정한다.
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
