import Link from "next/link";
export default function NotFound() {
  return (
    <section>
      <h1>일자리를 찾을 수 없습니다</h1>
      <p>일자리 목록에서 다시 확인해 주세요.</p>
      <Link href="/org/jobs">일자리 목록으로</Link>
    </section>
  );
}
