"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { serviceAction } from "./actions";
import type { ServiceOperation, ServiceInputs, ServiceData } from "./contracts";
export class ServiceError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string = "REQUEST_FAILED",
  ) {
    super(message);
  }
}
export async function service<K extends ServiceOperation>(
  operation: K,
  input: ServiceInputs[K],
): Promise<ServiceData[K]> {
  const result = await serviceAction(operation, input);
  if (!result.ok) {
    throw new ServiceError(
      result.error.status,
      result.error.message,
      result.error.code,
    );
  }
  return result.data as ServiceData[K];
}
export function useService<K extends ServiceOperation>(
  operation: K,
  input: ServiceInputs[K],
) {
  const router = useRouter();
  const key = JSON.stringify(input);
  const [state, setState] = useState<{
    key: string;
    data: ServiceData[K] | null;
    error: string;
    loading: boolean;
  }>({ key: "", data: null, error: "", loading: true });
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setState({ key, data: null, error: "", loading: true });
    });
    service(operation, JSON.parse(key))
      .then((data) => {
        if (active) setState({ key, data, error: "", loading: false });
      })
      .catch((error) => {
        if (active && error instanceof ServiceError && error.status === 401) {
          const audience = window.location.pathname.split("/")[1];
          if (["senior", "org", "business"].includes(audience))
            router.replace("/" + audience + "/login");
        }
        if (active)
          setState({
            key,
            data: null,
            error:
              error instanceof Error
                ? error.message
                : "요청을 처리하지 못했습니다.",
            loading: false,
          });
      });
    return () => {
      active = false;
    };
  }, [operation, key, version, router]);
  return {
    error: state.error,
    data: state.key === key ? state.data : null,
    loading: state.key !== key || state.loading,
    refresh,
  };
}
export function useMutation() {
  const router = useRouter();
  const busy = useRef(false),
    retry = useRef<{ signature: string; key: string } | null>(null);
  const [pending, setPending] = useState(false),
    [message, setMessage] = useState("");
  async function run(
    work: (key: (signature: string) => string) => Promise<void>,
  ) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setMessage("");
    try {
      await work((signature) => {
        if (retry.current?.signature !== signature)
          retry.current = { signature, key: crypto.randomUUID() };
        return retry.current.key;
      });
      retry.current = null;
    } catch (error) {
      if (error instanceof ServiceError && error.status === 401) {
        const audience = window.location.pathname.split("/")[1];
        if (["senior", "org", "business"].includes(audience))
          router.replace("/" + audience + "/login");
      }
      setMessage(
        error instanceof Error ? error.message : "요청을 처리하지 못했습니다.",
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return { pending, message, setMessage, run };
}
export function LoadState({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: string;
  retry: () => void;
}) {
  if (loading) return <p role="status">정보를 불러오고 있어요.</p>;
  if (error)
    return (
      <div role="alert">
        <p>{error}</p>
        <button type="button" onClick={retry}>
          다시 불러오기
        </button>
      </div>
    );
  return null;
}
export const labels: Record<string, string> = {
  MONTHLY: "월급",
  HOURLY: "시급",
  PUBLIC_SERVICE: "노인공익활동사업",
  COMPETENCY: "노인역량활용사업",
  COMMUNITY: "공동체사업단",
  TYPE_1: "유형1",
  TYPE_2: "유형2",
  TYPE_3: "유형3",
  MON: "월",
  TUE: "화",
  WED: "수",
  THU: "목",
  FRI: "금",
  SAT: "토",
  SUN: "일",
  MORNING: "오전",
  AFTERNOON: "오후",
  EVENING: "저녁",
  NOT_APPLIED: "미신청",
  RECEIVED: "접수",
  SCREENING: "심사",
  SELECTED: "선발",
  WAITLISTED: "대기",
  REJECTED: "거절",
  ELIGIBLE: "충족",
  INELIGIBLE: "미충족",
  UNCHECKED: "확인 필요",
  PENDING: "수락 대기",
  CONFIRMED: "배정 확정",
  UNASSIGNED: "미배정",
  OPEN: "모집 중",
  CLOSED: "종료",
  DRAFT: "작성 중",
  IN_PROGRESS: "처리 중",
  COMPLETED: "완료",
  PROPOSED: "수락 대기",
  ACCEPTED: "배정 확정",
  CANCELED: "취소",
  COMPLETE: "작성 완료",
  INCOMPLETE: "작성 중",
  SELF: "본인 입력",
  INTERVIEW: "인터뷰",
  AI: "AI 추출",
  ORG: "기관 입력",
  IMPORT: "이전 자료",
  OCR: "서류 추출",
};
export const label = (value: string | null | undefined) =>
  value ? labels[value] || value : "-";
export const schedule = (job: {
  workDays: string[];
  timeSlot?: string | null;
  workStartTime?: string | null;
  workEndTime?: string | null;
}) =>
  job.workDays.map(label).join("·") +
  " " +
  label(job.timeSlot) +
  " " +
  [job.workStartTime?.slice(0, 5), job.workEndTime?.slice(0, 5)]
    .filter(Boolean)
    .join("~");
export const pay = (job: {
  payAmount: number | null;
  payType: string;
  payNote: string | null;
}) =>
  job.payNote ||
  (job.payAmount === null
    ? "담당 기관 확인"
    : (job.payType === "HOURLY" ? "시급 " : "월 ") +
      job.payAmount.toLocaleString("ko-KR") +
      "원");
