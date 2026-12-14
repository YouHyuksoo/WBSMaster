/**
 * @file scripts/backfill-progress-snapshots.ts
 * @description
 * 화면에서 확정할 수 없는 지난 주차(이번 주 · 지난주보다 앞)의 고객 진행보고 확정본을 한 번에 만든다.
 *
 * 초보자 가이드:
 * - 왜: 화면은 이번 주 · 지난주만 확정한다. 진행보고를 프로젝트 중간에 쓰기 시작하면 앞 주차 확정본이 없다
 * - 실적: 지난 주차의 실적 기록이 없어 작업마다 min(그 주 일요일 계획 %, 지금 실적)으로 추정한다 (progress-snapshot-estimate.ts)
 * - 계획 % · 그 주 주간 업무보고 · 이슈 · 협의는 화면과 같은 collect → build 로 만든다
 * - 대상 DB 를 --target 으로 꼭 고른다: local = .env.local 의 DATABASE_URL, prod = DEV_DATABASE_URL. 시작할 때 호스트 · DB 이름을 출력한다
 * - --apply 가 없으면 주차별 숫자만 출력하고 아무것도 쓰지 않는다
 * - 이미 확정본이 있는 주차가 있으면 멈춘다. --replace 면 덮어쓴다. --remove 면 그 주차 확정본을 지운다(되돌리기)
 * - 실행 예:
 *   npx tsx scripts/backfill-progress-snapshots.ts --target prod --project <프로젝트 id> --weeks 1-6 --by <확정자 사용자 id>
 *   npx tsx scripts/backfill-progress-snapshots.ts --target prod --project <프로젝트 id> --weeks 1-6 --by <확정자 사용자 id> --apply
 *   npx tsx scripts/backfill-progress-snapshots.ts --target prod --project <프로젝트 id> --weeks 1-6 --remove --apply
 */

import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { estimatePastInput, type WeekActual } from "./progress-snapshot-estimate";

const arg = (name: string) => { const k = process.argv.indexOf("--" + name); return k >= 0 ? process.argv[k + 1] : undefined; };
const flag = (name: string) => process.argv.includes("--" + name);

function parseWeeks(v: string | undefined): number[] {
  if (!v) return [];
  const out = new Set<number>();
  for (const part of v.split(",")) {
    const [a, b] = part.split("-").map((x) => Number(x.trim()));
    if (!Number.isInteger(a) || (b !== undefined && !Number.isInteger(b))) throw new Error("--weeks 는 1-6 또는 1,2,3 모양이어야 합니다.");
    for (let w = a; w <= (b ?? a); w++) out.add(w);
  }
  return [...out].sort((x, y) => x - y);
}

async function main() {
  const target = arg("target");
  const projectId = arg("project");
  const weeks = parseWeeks(arg("weeks"));
  const by = arg("by");
  const apply = flag("apply"), replace = flag("replace"), remove = flag("remove");
  if (target !== "local" && target !== "prod") throw new Error("--target local 또는 --target prod 를 주세요.");
  if (!projectId || !weeks.length) throw new Error("--project <id> 와 --weeks <범위> 가 필요합니다.");
  if (!remove && !by) throw new Error("--by <확정자 사용자 id> 가 필요합니다.");

  const raw = target === "prod" ? process.env.DEV_DATABASE_URL : process.env.DATABASE_URL;
  if (!raw) throw new Error(target === "prod" ? ".env.local 에 DEV_DATABASE_URL 이 없습니다." : ".env.local 에 DATABASE_URL 이 없습니다.");
  const url = new URL(raw);
  const isLocalHost = ["127.0.0.1", "localhost"].includes(url.hostname);
  if (target === "local" && !isLocalHost) throw new Error("--target local 인데 DATABASE_URL 이 로컬이 아닙니다.");
  if (target === "prod" && isLocalHost) throw new Error("--target prod 인데 DEV_DATABASE_URL 이 로컬입니다.");
  // 앱 코드(src/lib/prisma)는 DATABASE_URL 을 읽는다 — import 전에 대상으로 맞춘다
  process.env.DATABASE_URL = raw;
  console.log(`대상 DB(${target}): ${url.hostname}:${url.port}${url.pathname} · ${apply ? "적용" : "미리보기"}`);

  const { prisma } = await import("../src/lib/prisma");
  const { collectReportInput } = await import("../src/lib/progress-report/collect");
  const { buildReport } = await import("../src/lib/progress-report/build");
  const { runChecks } = await import("../src/lib/progress-report/checks");
  const { currentProjectWeek } = await import("../src/lib/progress-report/report-week");
  try {
    const project = await prisma.project.findUnique({ where: { id: projectId }, select: { name: true } });
    if (!project) throw new Error("프로젝트가 없습니다: " + projectId);
    const current = await currentProjectWeek(projectId);
    if (current === null) throw new Error("프로젝트 시작일이 없어 주차를 정할 수 없습니다.");
    const tooNew = weeks.filter((w) => w < 1 || w >= current - 1);
    if (tooNew.length) throw new Error(`${tooNew.join(", ")}주차는 받지 않습니다. 이번 주(${current}) · 지난주(${current - 1})는 화면에서 확정하세요.`);
    const existing = (await prisma.progressReportSnapshot.findMany({ where: { projectId, weekNumber: { in: weeks } }, select: { weekNumber: true } })).map((s) => s.weekNumber).sort((a, b) => a - b);
    console.log(`프로젝트: ${project.name} · 이번 주 ${current}주차 · 대상 ${weeks.join(", ")}주차 · 이미 확정된 주차: ${existing.join(", ") || "없음"}`);

    if (remove) {
      if (!apply) { console.log(`--apply 를 주면 ${existing.join(", ") || "(없음)"}주차 확정본을 지웁니다.`); return; }
      const r = await prisma.progressReportSnapshot.deleteMany({ where: { projectId, weekNumber: { in: weeks } } });
      console.log(`확정본 ${r.count}건을 지웠습니다.`);
      return;
    }
    if (existing.length && !replace) throw new Error(`이미 확정본이 있습니다(${existing.join(", ")}주차). 덮어쓰려면 --replace.`);
    const user = await prisma.user.findUnique({ where: { id: by! }, select: { name: true } });
    if (!user) throw new Error("확정자 사용자가 없습니다: " + by);

    // 대상보다 앞 주차에 이미 있는 확정본 · 수기 실적은 그대로 누계에 쓴다
    const earlier: WeekActual[] = (await collectReportInput(projectId, weeks[0])).weekActuals.map((a) => ({ week: a.week, value: a.value }));
    const rows: { week: number; model: object; baselineVersion: number | null }[] = [];
    for (const week of weeks) {
      const input = estimatePastInput(await collectReportInput(projectId, week), earlier);
      const blocks = runChecks(input).filter((c) => c.level === "BLOCK");
      if (blocks.length) throw new Error(`${week}주차 확정 막음: ${blocks.map((b) => b.message).join(" / ")}`);
      const model = buildReport(input);
      const total = model.slide1.gantt.find((g) => g.isTotal)!;
      if (total.actual.value === null) throw new Error(`${week}주차 전체 실적을 계산할 수 없습니다.`);
      earlier.push({ week, value: total.actual.value });
      rows.push({ week, model, baselineVersion: input.baseline?.version ?? null });
      const l1 = model.slide1.gantt.filter((g) => !g.isTotal).map((g) => `${String(g.label.value).split(".")[0]}:${g.actual.value}`).join(" ");
      console.log(`${week}주차 (${input.weekStart} ~ ${input.weekEnd}, 기준일 ${input.asOf}) 계획 ${total.plan.value}% · 실적 ${total.actual.value}% · 판정 ${total.verdict.value} | 대분류 실적 ${l1} | 금주 진행 ${model.slide5.thisWeek.length} · 계획 외 ${model.slide5.unplanned.length} · 차주 계획 ${model.slide5.nextPlan.length}(${model.slide5.nextPlanSource}) · 이슈 ${model.slide3.issues.length} · 협의 ${model.slide4.discussions.length}`);
    }
    if (!apply) { console.log("미리보기만 했습니다. --apply 를 주면 위 숫자로 확정본을 넣습니다."); return; }
    await prisma.$transaction(rows.map((r) => prisma.progressReportSnapshot.upsert({
      where: { projectId_weekNumber: { projectId, weekNumber: r.week } },
      create: { projectId, weekNumber: r.week, model: r.model, baselineVersion: r.baselineVersion, confirmedById: by! },
      update: { model: r.model, baselineVersion: r.baselineVersion, confirmedById: by!, confirmedAt: new Date() },
    })));
    console.log(`확정본 ${rows.length}건을 넣었습니다 (확정자 ${user.name ?? by}).`);
  } finally {
    await prisma.$disconnect();
    await (globalThis as unknown as { pool?: { end: () => Promise<void> } }).pool?.end();
  }
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
