import { Suspense } from "react";
import { DesktopApiBoundary } from "@/features/service-api/desktop-boundary";
import "@/features/org-workspace/org-workspace.css";
import "@/features/org-workspace/workspace-design.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "JOB담 기관 업무 공간" };

export default function OrgLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p role="status">로그인 정보를 확인하고 있습니다.</p>}>
      <DesktopApiBoundary audience="org">{children}</DesktopApiBoundary>
    </Suspense>
  );
}
