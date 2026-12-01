"use client";
import { useSenior } from "./store";
export function Vacancy({ jobId, base }: { jobId: string; base: number }) {
  const { data } = useSenior();
  const released =
    data.proposal?.jobId === jobId && data.proposal.status === "REJECTED";
  return <>{base + (released ? 1 : 0)}명</>;
}
