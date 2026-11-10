import { notFound } from "next/navigation";
import { talents } from "@/features/org-talents/data";
import { TalentDetail } from "@/features/org-talents/talent-detail";
export function generateStaticParams() {
  return talents.map(({ id }) => ({ id }));
}
export default async function TalentProfile({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const talent = talents.find((item) => item.id === id);
  if (!talent) notFound();
  return <TalentDetail key={talent.id} talent={talent} />;
}
