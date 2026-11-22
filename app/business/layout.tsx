import "@/features/org-workspace/org-workspace.css";
import "@/features/business/business.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "JOB담 민간 수요처" };
export default function BusinessLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
