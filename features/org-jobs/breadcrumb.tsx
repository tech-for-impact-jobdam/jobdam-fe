"use client";

import { usePathname } from "next/navigation";

export function OrgJobBreadcrumb() {
  const pathname = usePathname();
  return (
    <span>
      기관 업무 공간 <span aria-hidden="true">/</span>{" "}
      {pathname.startsWith("/org/talents")
        ? pathname === "/org/talents" || pathname === "/org/talents/"
          ? "시니어 목록"
          : "시니어 상세"
        : pathname === "/org/jobs" || pathname === "/org/jobs/"
          ? "일자리풀"
          : pathname === "/org/jobs/new" || pathname.endsWith("/edit")
            ? "일자리 등록·수정"
            : "일자리 상세"}
    </span>
  );
}
