"use client";

import { useMemo, useSyncExternalStore } from "react";
import { orgJobs, type OrgJob } from "./data";
import { formKeys, type JobFormValues } from "./editor-model";

const key = "jobdam:demo:org-jobs:v1";
const eventName = "jobdam:org-jobs-changed";
type State = {
  version: 1;
  jobs: OrgJob[];
  drafts: Record<string, JobFormValues>;
};
const seed: State = { version: 1, jobs: orgJobs, drafts: {} };

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(eventName, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(eventName, callback);
  };
}
function snapshot() {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "unavailable";
  }
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function validJob(value: unknown): value is OrgJob {
  if (!isRecord(value)) return false;
  const strings = [
    "id",
    "title",
    "category",
    "region",
    "schedule",
    "summary",
    "taskSummary",
    "requiredConditions",
    "officialEligibility",
    "support",
    "compensation",
  ];
  return (
    strings.every((name) => typeof value[name] === "string") &&
    (value.status === "조건 확인 완료" || value.status === "보완 필요") &&
    ["tasks", "conditions", "preferences"].every(
      (name) =>
        Array.isArray(value[name]) &&
        value[name].every((item: unknown) => typeof item === "string"),
    ) &&
    ["totalCapacity", "assignedCount", "capacity"].every(
      (name) => Number.isSafeInteger(value[name]) && Number(value[name]) >= 0,
    ) &&
    Number(value.totalCapacity) >= 1 &&
    Number(value.capacity) ===
      Number(value.totalCapacity) - Number(value.assignedCount) &&
    (value.missing === undefined || typeof value.missing === "string")
  );
}
function parse(raw: string): State {
  if (!raw) return seed;
  const value: unknown = JSON.parse(raw);
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !Array.isArray(value.jobs) ||
    !value.jobs.every(validJob) ||
    !isRecord(value.drafts) ||
    !Object.values(value.drafts).every(
      (draft) =>
        isRecord(draft) &&
        formKeys.every((name) => typeof draft[name] === "string"),
    ) ||
    new Set(value.jobs.map((job) => job.id)).size !== value.jobs.length
  )
    throw new Error("저장된 데이터 형식을 확인할 수 없습니다.");
  return value as State;
}
function change(update: (state: State) => State): string | null {
  try {
    const state = parse(snapshot());
    localStorage.setItem(key, JSON.stringify(update(state)));
    window.dispatchEvent(new Event(eventName));
    return null;
  } catch {
    return "저장하지 못했습니다. 브라우저 저장 공간과 저장된 데이터를 확인한 뒤 다시 시도해 주세요.";
  }
}
export function useJobStore() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const result = useMemo(() => {
    try {
      return { state: parse(raw), error: "" };
    } catch {
      return {
        state: seed,
        error:
          "브라우저의 저장 데이터를 읽을 수 없습니다. 저장 공간 설정을 확인해 주세요.",
      };
    }
  }, [raw]);
  return {
    ...result.state,
    ready,
    error: result.error,
    saveJob(job: OrgJob, draftKey: string) {
      return change((state) => {
        const drafts = { ...state.drafts };
        delete drafts[draftKey];
        return {
          ...state,
          drafts,
          jobs: state.jobs.some((item) => item.id === job.id)
            ? state.jobs.map((item) => (item.id === job.id ? job : item))
            : [...state.jobs, job],
        };
      });
    },
    saveDraft(draftKey: string, values: JobFormValues) {
      return change((state) => ({
        ...state,
        drafts: { ...state.drafts, [draftKey]: values },
      }));
    },
  };
}
