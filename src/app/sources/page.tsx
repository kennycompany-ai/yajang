import type { Metadata } from "next";
import Link from "next/link";
import { readFileSync } from "node:fs";
import path from "node:path";
import { SOURCES, CASE_CHECK, shopCounts, statusCounts, num, type ShopStats } from "@/lib/sources";
import s from "./page.module.css";

export const metadata: Metadata = { title: "데이터 출처 — 야장 길잡이" };
export const dynamic = "force-dynamic";

/** 판정 데이터 집계 — data-pipeline 이 만든 정적 파일을 서버에서 읽는다 */
function readStats(): ShopStats {
  return JSON.parse(readFileSync(path.join(process.cwd(), "public", "boundary", "seoul-shops-stats.json"), "utf-8"));
}

const COLS = ["데이터", "제공 기관", "받는 방식", "기준일·수집일", "쓰는 곳"] as const;

export default function SourcesPage() {
  const stats = readStats();
  const c = shopCounts(stats);
  const rows = statusCounts(stats);

  return (
    <main className={s.page}>
      <p className={s.back}><Link href="/">← 지도로 돌아가기</Link></p>
      <h1 className={s.h1}>데이터 출처</h1>
      <p className={s.lead}>지도와 판정에 쓴 공공데이터, 받은 방식과 기준일입니다. 아래 숫자는 판정 데이터 파일의 값을 그대로 옮겼습니다.</p>

      <section className={s.sec} aria-labelledby="sec-shops">
        <h2 id="sec-shops" className={s.h2}>가게 수</h2>
        <dl className={s.counts}>
          <div><dt>영업 중 가게 (전체)</dt><dd data-testid="shops-total">{num(c.total)}</dd></div>
          <div><dt>지도에 연결한 가게</dt><dd data-testid="shops-mapped">{num(c.mapped)}</dd></div>
          <div>
            <dt>연결 못 한 가게</dt><dd data-testid="shops-missing">{num(c.missing)}</dd>
            <ul className={s.reasons}>
              {c.reasons.map(([why, n]) => (
                <li key={why}>{why} <b data-testid={`missing-${why}`}>{num(n)}</b></li>
              ))}
            </ul>
          </div>
        </dl>
        <p className={s.note}>서울 일반음식점·휴게음식점 인허가 중 영업 중인 가게입니다. 가게 위치를 필지(땅 한 칸)에 이은 가게만 지도에 점으로 나옵니다.</p>
      </section>

      <section className={s.sec} aria-labelledby="sec-status">
        <h2 id="sec-status" className={s.h2}>판정 상태별 가게 수</h2>
        <table className={s.tbl}>
          <thead><tr><th scope="col">판정</th><th scope="col" className={s.n}>가게 수</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.st}>
                <td><span className={s.dot} style={{ background: r.color }} aria-hidden="true" />{r.label}</td>
                <td className={s.n}>{num(r.n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={s.note}>판정 데이터 생성 {stats.fetched_at} · 판정은 「조례상」 기준이며, 땅 구분은 확인 출발점이지 증명이 아닙니다.</p>
      </section>

      <section className={s.sec} aria-labelledby="sec-case">
        <h2 id="sec-case" className={s.h2}>사례 검증</h2>
        <p className={s.case}>
          {CASE_CHECK.area} {CASE_CHECK.total}곳 중 {CASE_CHECK.match}곳은 두 출처({CASE_CHECK.compared.join("·")})의 용도지역이 일치 ·
          불일치 {CASE_CHECK.mismatch}곳 · 건축물대장 없음 {CASE_CHECK.noLedger}곳
        </p>
        <p className={s.note}>한 동네를 두 출처로 대조한 사례입니다. 서울 전체를 대조한 결과는 아닙니다.</p>
      </section>

      <section className={s.sec} aria-labelledby="sec-list">
        <h2 id="sec-list" className={s.h2}>데이터 목록</h2>
        <table className={`${s.tbl} ${s.stack}`} aria-label="데이터 출처">
          <thead><tr>{COLS.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>
            {SOURCES.map((x) => (
              <tr key={x.id}>
                <td data-label={COLS[0]}>
                  {x.url ? <a href={x.url} target="_blank" rel="noopener noreferrer">{x.name}</a> : x.name}
                  {x.seoulOpenData && <span className={s.badge}>서울 열린데이터</span>}
                </td>
                <td data-label={COLS[1]}>{x.org}</td>
                <td data-label={COLS[2]}>{x.method}</td>
                <td data-label={COLS[3]}>{x.at || "—"}</td>
                <td data-label={COLS[4]}>{x.usedFor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
