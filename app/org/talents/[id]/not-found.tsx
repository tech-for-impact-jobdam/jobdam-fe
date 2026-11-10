import Link from "next/link";
export default function NotFound() {
  return (
    <section>
      <h1>시니어 정보를 찾을 수 없습니다</h1>
      <p>인력풀 목록에서 다시 확인해 주세요.</p>
      <Link href="/org/talents">시니어 목록으로</Link>
    </section>
  );
}
