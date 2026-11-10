"use client";

import { usePathname } from "next/navigation";

export function OrgJobBreadcrumb() {
  const pathname = usePathname();
  return (
    <span>
      기관 업무 공간 <span aria-hidden="true">/</span>{" "}
      {pathname === "/org/jobs" || pathname === "/org/jobs/"
        ? "일자리풀"
        : "일자리 상세"}
    </span>
  );
}
