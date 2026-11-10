import { orgJobs } from "@/features/org-jobs/data";
import { JobDetail } from "@/features/org-jobs/job-detail";
export function generateStaticParams() {
  return orgJobs.map(({ id }) => ({ id }));
}
export default async function OrgJobDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <JobDetail id={id} />;
}
