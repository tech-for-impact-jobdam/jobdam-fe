export function DesktopTerms({ business = false }: { business?: boolean }) {
  return (
    <>
      <details className="terms-detail">
        <summary>
          {business ? "민간 수요처" : "중개기관"} 서비스 이용약관 보기
        </summary>
        <p>
          {business
            ? "공개에 동의한 업무 프로필을 열람하고 고용 문의를 남길 수 있습니다. 기관에서 실제 고용 연계를 안내합니다."
            : "소속 기관의 상담·선발·배정 지원 업무를 위해 서비스를 이용합니다. 담당자는 인력과 일자리 정보를 관리하고 배정 제안을 보냅니다."}
        </p>
      </details>
      <details className="terms-detail">
        <summary>개인정보 수집·이용 내용 보기</summary>
        <p>
          {business
            ? "기업·기관명, 담당자 이름과 인증 연락처는 계정 관리 및 고용 문의 연결에 이용합니다."
            : "소속 기관, 담당자 이름과 인증 연락처는 기관 회원가입 및 계정 관리에 이용합니다."}
        </p>
      </details>
    </>
  );
}
