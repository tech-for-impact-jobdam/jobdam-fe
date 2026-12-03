import { Suspense } from "react";
import { DesktopApiBoundary } from "@/features/service-api/desktop-boundary";
import "@/features/org-workspace/org-workspace.css";
import "@/features/business/business.css";
import "@/features/org-workspace/workspace-design.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "JOB담 민간 수요처" };
export default function BusinessLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<p role="status">로그인 정보를 확인하고 있습니다.</p>}>
      <DesktopApiBoundary audience="business">{children}</DesktopApiBoundary>
    </Suspense>
  );
}
