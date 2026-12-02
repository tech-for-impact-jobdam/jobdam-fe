"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/senior");
  }, [router]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-white p-6 text-xl text-black">
      <p role="status">시니어 서비스로 이동하고 있어요.</p>
      <Link className="underline underline-offset-4" href="/senior">
        바로가기
      </Link>
    </main>
  );
}
