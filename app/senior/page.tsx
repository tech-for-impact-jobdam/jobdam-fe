import Link from "next/link";
import s from "@/features/senior/senior.module.css";
export default function Landing() {
  return (
    <>
      <p className={s.eyebrow}>시니어클럽 방문 준비</p>
      <h1>
        오시기 전에
        <br />
        서류를 챙겨주세요.
      </h1>
      <section className={`${s.card} ${s.highlight}`}>
        <span className={s.badge}>미리 발급할 필수 서류</span>
        <h2>주민등록등본</h2>
        <p>
          가까운 주민센터에서
          <br />
          발급받을 수 있어요.
        </p>
        <p className={`${s.notice} ${s.whiteNotice}`}>
          <strong>신분증을 챙겨 가세요.</strong>
        </p>
        <details>
          <summary>다른 발급 방법 보기</summary>
          <p>무인민원발급기나 정부24에서도 발급받을 수 있어요.</p>
          <a
            href="https://m.gov.kr/mw/AA020InfoCappView.do?CappBizCD=13100000015&HighCtgCD=A01010001&Mcode=10200"
            target="_blank"
            rel="noreferrer"
            className={s.secondary}
            aria-label="정부24 발급 안내 (새 창에서 열기)"
          >
            정부24 발급 안내 ↗
          </a>
        </details>
      </section>
      <details>
        <summary>추가로 필요한 서류</summary>
        <p>기관에서 요청받은 경우에만 준비하세요.</p>
        <ul>
          <li>주민등록초본</li>
          <li>건강보험자격득실확인서</li>
          <li>연금·수급·장애·보훈 증빙</li>
          <li>경력·교육·자격 증빙</li>
        </ul>
      </details>
      <p className={`${s.muted} ${s.separator}`}>
        발급일 기준과 추가 서류는
        <br />
        방문할 시니어클럽에 확인해 주세요.
      </p>
      <Link href="/senior/login" className={s.button}>
        로그인하기
      </Link>
    </>
  );
}
