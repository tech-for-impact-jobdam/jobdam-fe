"use client";
import { useService } from "./client";

// The detail API supplies a region ID but no name. Use the public list's
// server-provided name; never derive a district from the street address.
export function JobRegion({ regionId }: { regionId: string }) {
  const query = useService("seniorJobs", { query: { limit: 100 } });
  const region = query.data?.items.find(
    (job) => job.regionId === regionId,
  )?.regionLabel;
  return <>{region || (query.loading ? "지역 확인 중" : "지역 정보 미제공")}</>;
}
export function Heart({ selected }: { selected: boolean }) {
  return (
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
  );
}
