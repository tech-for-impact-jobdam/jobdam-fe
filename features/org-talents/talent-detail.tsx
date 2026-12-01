"use client";

import Link from "next/link";
import { useState } from "react";
import { ReviewForm } from "./review-form";
import { useTalentReviews } from "./review-store";
import type { Talent } from "./data";
import styles from "@/features/org-jobs/org-jobs.module.css";
import talentStyles from "./talents.module.css";

const tabs = ["업무 프로필", "수행조건", "행정·선발", "증빙·검증"];
export function TalentDetail({ talent }: { talent: Talent }) {
  const [active, setActive] = useState(0);
  const reviews = useTalentReviews();
  const verification = reviews.ready
    ? (reviews.talents.find((item) => item.id === talent.id)?.verification ??
      talent.verification)
    : talent.verification;
  return (
    <>
      <Link href="/org/talents" className={styles.backLink}>
        ← 시니어 목록
      </Link>
      <div className={styles.pageHeading}>
        <div>
          <h1>{talent.name} · 시니어 상세</h1>
          <p className={styles.eyebrow}>
            가상 프로필 {talent.id.toUpperCase()} · 대전중구시니어클럽 담당
          </p>
        </div>
        <div className={talentStyles.statuses}>
          <span
            className={
              talent.selection === "선발 완료"
                ? styles.goodBadge
                : styles.warningBadge
            }
          >
            {talent.selection}
          </span>
          <span
            className={
              verification === "기관 확인 완료"
                ? styles.goodBadge
                : talentStyles.neutralBadge
            }
          >
            {verification}
          </span>
        </div>
      </div>
      <div
        role="tablist"
        aria-label="시니어 상세 정보"
        className={talentStyles.tabs}
      >
        {tabs.map((tab, index) => (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`talent-tab-${index}`}
            aria-selected={active === index}
            aria-controls={`talent-panel-${index}`}
            tabIndex={active === index ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={(event) => {
              let next: number;
              if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
              else if (event.key === "ArrowLeft")
                next = (index + tabs.length - 1) % tabs.length;
              else if (event.key === "Home") next = 0;
              else if (event.key === "End") next = tabs.length - 1;
              else return;
              event.preventDefault();
              setActive(next);
              document.getElementById(`talent-tab-${next}`)?.focus();
            }}
          >
            {tab}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`talent-panel-${active}`}
        aria-labelledby={`talent-tab-${active}`}
        tabIndex={0}
        className={talentStyles.tabPanel}
      >
        {active === 0 && (
          <div className={styles.detailGrid}>
            <section className={styles.panel}>
              <h2>경력·생활경험</h2>
              <p className={talentStyles.experience}>{talent.experience}</p>
              <p>{talent.tasks.join(" · ")}</p>
              <div className={talentStyles.tags}>
                <span>본인 입력</span>
                <span>본인 확인 {talent.id === "s-004" ? "전" : "완료"}</span>
              </div>
            </section>
            <section className={styles.panel}>
              <h2>구조화된 역량</h2>
              <div className={styles.chips}>
                {talent.skills.map((skill) => (
                  <span key={skill}>{skill}</span>
                ))}
              </div>
              <div className={talentStyles.tags}>
                <span
                  className={
                    talent.skillSource === "AI 추출 후보"
                      ? talentStyles.aiSource
                      : undefined
                  }
                >
                  {talent.skillSource}
                </span>
                <span
                  className={
                    talent.skillReview === "기관 미검토"
                      ? talentStyles.pendingReview
                      : undefined
                  }
                >
                  {talent.skillReview}
                </span>
              </div>
              <details className={talentStyles.evidence}>
                <summary>경험 근거·원문 보기</summary>
                <p>{talent.evidence}</p>
              </details>
            </section>
            <section className={styles.panel}>
              <h2>희망조건</h2>
              <dl className={styles.facts}>
                <div>
                  <dt>희망 지역</dt>
                  <dd>{talent.region}</dd>
                </div>
                <div>
                  <dt>가능 시간</dt>
                  <dd>{talent.schedule}</dd>
                </div>
                <div>
                  <dt>선호 업무</dt>
                  <dd>{talent.preferredWork}</dd>
                </div>
                <div>
                  <dt>기피 업무</dt>
                  <dd>{talent.avoidedWork}</dd>
                </div>
              </dl>
            </section>
            <section className={styles.panel}>
              <h2>공개 상태</h2>
              <span
                className={
                  talent.publicConsent
                    ? styles.goodBadge
                    : talentStyles.neutralBadge
                }
              >
                {talent.publicConsent
                  ? "일부 업무 정보 공개 동의"
                  : "외부 공개 미동의"}
              </span>
              <p className={styles.note}>
                공개 여부와 범위는 시니어 본인의 선택입니다.
              </p>
              {talent.publicConsent && (
                <p className={styles.note}>
                  공개 항목: 경력 요약·기관 확인 역량·희망 직무·지역·시간
                </p>
              )}
            </section>
          </div>
        )}
        {active === 1 && (
          <section className={styles.tablePanel}>
            <div className={styles.tableHeading}>
              <h2>업무수행 가능조건</h2>
            </div>
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <caption className={styles.srOnly}>
                  수행조건별 본인 응답과 정보 확인 상태
                </caption>
                <thead>
                  <tr>
                    <th scope="col">조건</th>
                    <th scope="col">본인 응답</th>
                    <th scope="col">확인 상태</th>
                  </tr>
                </thead>
                <tbody>
                  {talent.conditions.map((condition) => (
                    <tr key={condition.name}>
                      <th scope="row">{condition.name}</th>
                      <td>{condition.response}</td>
                      <td>{condition.verification}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        {active === 2 && (
          <section className={styles.panel}>
            <h2>공식 사업 자격·선발</h2>
            <p>
              공식 사업 자격·선발 결과는 직무 적합성 추천과 구분하여 확인합니다.
            </p>
            <dl className={styles.facts}>
              <div>
                <dt>사업 유형</dt>
                <dd>{talent.category}</dd>
              </div>
              <div>
                <dt>공식 참여 자격</dt>
                <dd>{talent.eligibility}</dd>
              </div>
              <div>
                <dt>공식 선발 결과</dt>
                <dd>{talent.selection}</dd>
              </div>
              <div>
                <dt>확인 기록</dt>
                <dd>{talent.selectionNote}</dd>
              </div>
            </dl>
          </section>
        )}
        {active === 3 && (
          <section className={styles.tablePanel}>
            <div className={styles.tableHeading}>
              <h2>정보 출처·증빙·검증</h2>
            </div>
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <caption className={styles.srOnly}>
                  정보 항목의 출처와 본인 확인·기관 검토 상태
                </caption>
                <thead>
                  <tr>
                    <th scope="col">정보</th>
                    <th scope="col">출처</th>
                    <th scope="col">본인 확인</th>
                    <th scope="col">기관 검토</th>
                  </tr>
                </thead>
                <tbody>
                  {talent.evidenceRows.map((row) => (
                    <tr key={row.item}>
                      <th scope="row">{row.item}</th>
                      <td>{row.source}</td>
                      <td>{row.self}</td>
                      <td>{row.agency}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={talentStyles.tableNote}>
              AI·OCR 추출과 본인 확인, 기관 검토 상태를 구분합니다.
            </p>
          </section>
        )}
      </div>
      <ReviewForm talentId={talent.id} section={tabs[active]} />
      <div className={styles.detailFooter}>
        <Link href="/org/talents" className={styles.outlineButton}>
          목록으로
        </Link>
      </div>
    </>
  );
}
