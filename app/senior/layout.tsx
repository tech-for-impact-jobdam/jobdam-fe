import "@/features/senior/design/tokens.css";
import "@/features/senior/design/components.css";
import { Suspense } from "react";
import { SeniorAuthBoundary } from "@/features/auth/senior-boundary";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p role="status">로그인 정보를 확인하고 있어요.</p>}>
      <SeniorAuthBoundary>{children}</SeniorAuthBoundary>
    </Suspense>
  );
}
