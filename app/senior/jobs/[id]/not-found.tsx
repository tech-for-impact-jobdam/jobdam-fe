import Link from "next/link";
export default function JobNotFound() {
  return (
    <section>
      <h1>일자리를 찾을 수 없어요</h1>
      <p>주소를 확인하거나 목록에서 다른 일을 살펴보세요.</p>
      <Link href="/senior/jobs">일자리 목록으로 돌아가기</Link>
    </section>
  );
}
