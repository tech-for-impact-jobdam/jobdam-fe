"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function OrgNavigation() {
  const pathname = usePathname();
  return (
    <nav aria-label="기관 업무 메뉴">
      <button disabled>대시보드</button>
      <Link
        href="/org/talents"
        aria-current={pathname.startsWith("/org/talents") ? "page" : undefined}
      >
        시니어 인력풀{" "}
        {pathname.startsWith("/org/talents") && (
          <span aria-hidden="true">→</span>
        )}
      </Link>
      <Link
        href="/org/jobs"
        aria-current={pathname.startsWith("/org/jobs") ? "page" : undefined}
      >
        일자리풀{" "}
        {pathname.startsWith("/org/jobs") && <span aria-hidden="true">→</span>}
      </Link>
      <button disabled>적합성 매칭</button>
      <button disabled>민간 수요처 문의</button>
      <button disabled>계정·동의 설정</button>
    </nav>
  );
}
