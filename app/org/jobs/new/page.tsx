import type { Metadata } from "next";
import { JobEditor } from "@/features/org-jobs/job-editor";
export const metadata: Metadata = { title: "일자리 등록 | JOB담 기관" };
export default function NewJob() {
  return <JobEditor />;
}
