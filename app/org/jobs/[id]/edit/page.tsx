import { JobEditor } from "@/features/org-jobs/job-editor";
export default async function EditJob({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <JobEditor id={id} />;
}
