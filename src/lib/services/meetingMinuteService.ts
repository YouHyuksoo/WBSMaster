/**
 * @file src/lib/services/meetingMinuteService.ts
 * @description 회의록 생성 서비스입니다. 회의록 화면(POST /api/meeting-minutes)과 화이트보드 승인이 같이 씁니다.
 * 초보자 가이드:
 * - createMeetingMinute(projectId, body): 회의 목적(title) · 일자(meetingDate, YYYY-MM-DD) 필수, 내용 항목(items) 은 선택.
 * - 문서번호(YYYYMMDD-NNN)는 회의 일자별 순번으로 여기서 붙인다. 화면과 화이트보드가 같은 번호 규칙을 쓴다.
 * - 권한 검사는 부르는 쪽(라우트 · 화이트보드 승인)이 먼저 한다.
 */
import { prisma } from "@/lib/prisma";
import { buildMinuteCode, dateKey, normalizeItems, pickMinuteFields } from "@/lib/meeting-minutes";

const includeItems = { items: { orderBy: { sortOrder: "asc" as const } } };

export async function createMeetingMinute(projectId: string, body: Record<string, unknown>) {
  if (!("title" in body) || !("meetingDate" in body)) {
    return { success: false as const, error: "회의 목적과 일자는 필수입니다.", status: 400 };
  }
  const { fields, error } = pickMinuteFields(body);
  if (error) return { success: false as const, error, status: 400 };
  try {
    const meetingDate = fields.meetingDate!;
    const data = await prisma.$transaction(async (tx) => {
      const last = await tx.meetingMinute.findFirst({ where: { projectId }, orderBy: { sequence: "desc" } });
      const sameDay = await tx.meetingMinute.findMany({
        where: { projectId, code: { startsWith: `${dateKey(meetingDate)}-` } },
        select: { code: true },
      });
      return tx.meetingMinute.create({
        data: {
          ...fields,
          title: fields.title!,
          meetingDate,
          projectId,
          sequence: (last?.sequence ?? 0) + 1,
          code: buildMinuteCode(meetingDate, sameDay.map((m) => m.code)),
          items: { create: normalizeItems(body.items) },
        },
        include: includeItems,
      });
    });
    return { success: true as const, data };
  } catch (e) {
    console.error("회의록 생성 실패:", e);
    return { success: false as const, error: "회의록을 생성할 수 없습니다.", status: 500 };
  }
}
