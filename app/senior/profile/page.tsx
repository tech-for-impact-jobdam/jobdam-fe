import { Suspense } from "react";
import { Profile } from "@/features/senior/profile";
type Props = { searchParams: Promise<{ edit?: string }> };
export default function Page({ searchParams }: Props) {
  return (
    <Suspense fallback={<p role="status">정보를 불러오고 있어요.</p>}>
      <ProfileContent searchParams={searchParams} />
    </Suspense>
  );
}
async function ProfileContent({ searchParams }: Props) {
  const { edit } = await searchParams;
  return (
    <Profile
      key={edit === "1" ? "edit" : "view"}
      initialEditing={edit === "1"}
    />
  );
}
