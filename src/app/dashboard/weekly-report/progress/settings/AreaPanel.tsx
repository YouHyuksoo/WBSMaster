/**
 * @file src/app/dashboard/weekly-report/progress/settings/AreaPanel.tsx
 * @description
 * 문제 영역(2단계) 편집 + 작업별 영역 배정 패널.
 *
 * 초보자 가이드:
 * 1. 영역이 없으면 "초기값으로 만들기"(설비 · 인프라[네트워크 · 프린터 · 스캐너 · 서버 · DB] · OPCUA · 비즈니스프로세스 · 기능구현)
 * 2. 이슈 · 협의 · 작업에서 쓰는 영역은 지울 수 없다 (서버가 409)
 * 3. 작업별 영역: 기본은 단기 프로젝트 아래 말단 작업만 보인다 (전체 보기 가능)
 */

"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, useToast } from "@/components/ui";
import { useWbsItems } from "@/hooks";
import { useProgressAreas, useSaveAreas, useSaveProgressSettings, useSeedAreas } from "@/hooks/useProgressReport";
import type { AreaInput, ProgressSettings } from "@/lib/progress-report/api-types";
import { INPUT, Panel } from "./ui";

const err = (e: unknown) => (e instanceof Error ? e.message : "저장할 수 없습니다.");

export function AreaPanel({ projectId, settings, active }: { projectId: string; settings: ProgressSettings; active: boolean }) {
  const toast = useToast();
  const { data: areas = [] } = useProgressAreas(projectId);
  const { data: wbs = [] } = useWbsItems({ projectId, flat: true });
  const seed = useSeedAreas(projectId);
  const saveAreas = useSaveAreas(projectId);
  const saveSettings = useSaveProgressSettings(projectId);
  const [tree, setTree] = useState<AreaInput[]>([]);
  useEffect(() => setTree(areas.map((a) => ({ id: a.id, name: a.name, children: a.children.map((c) => ({ id: c.id, name: c.name })) }))), [areas]);
  const [assign, setAssign] = useState<Record<string, string>>(settings.wbsAreas);
  useEffect(() => setAssign(settings.wbsAreas), [settings.wbsAreas]);
  const [all, setAll] = useState(false);

  const sprintIds = new Set(settings.sprints.map((s) => s.wbsId));
  const under = (w: { parentId?: string }): boolean => { let p = w.parentId; while (p) { if (sprintIds.has(p)) return true; p = wbs.find((x) => x.id === p)?.parentId; } return false; };
  const leaves = useMemo(() => wbs.filter((w) => !w.hasChildren).filter((w) => all || under(w)).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [wbs, all, settings.sprints]);
  const options = areas.flatMap((a) => [{ id: a.id, label: a.name }, ...a.children.map((c) => ({ id: c.id, label: `${a.name} > ${c.name}` }))]);
  const upd = (i: number, p: Partial<AreaInput>) => setTree(tree.map((a, j) => (j === i ? { ...a, ...p } : a)));

  const onSaveTree = async () => { try { await saveAreas.mutateAsync(tree); toast.success("문제 영역을 저장했습니다."); } catch (e) { toast.error(err(e)); } };
  const onSeed = async () => { try { await seed.mutateAsync(undefined); toast.success("초기 영역을 만들었습니다."); } catch (e) { toast.error(err(e)); } };
  const onSaveAssign = async () => {
    const changed = leaves.filter((w) => (assign[w.id] ?? "") !== (settings.wbsAreas[w.id] ?? "")).map((w) => ({ wbsId: w.id, areaId: assign[w.id] || null }));
    if (!changed.length) return toast.info?.("바뀐 배정이 없습니다.");
    try { await saveSettings.mutateAsync({ wbsAreas: changed }); toast.success(`작업 ${changed.length}건의 영역을 저장했습니다.`); } catch (e) { toast.error(err(e)); }
  };

  return (
    <Panel id="area" title="문제 영역 · 작업별 영역" desc={'영역 목록은 작업 · 이슈 · 협의가 같이 쓴다. 단기 프로젝트 작업마다 영역을 고르면 1장 영역별 현황 · 2장 작업별 진도가 그 영역으로 묶이고, 안 고르면 "미분류"로 나간다. 인프라는 장비 구매 · 설치 · 셋팅 같은 물리 작업만.'} active={active}>
      {areas.length === 0 ? (
        <div className="flex items-center gap-3">
          <span className="text-sm text-text-secondary">영역이 없습니다.</span>
          <Button variant="primary" size="sm" onClick={onSeed} disabled={seed.isPending}>초기값으로 만들기</Button>
        </div>
      ) : (
        <div className="space-y-2">
          {tree.map((a, i) => (
            <div key={a.id ?? `n${i}`} className="rounded-lg border border-border dark:border-border-dark p-2 space-y-1">
              <div className="flex gap-2">
                <input className={INPUT} value={a.name} onChange={(e) => upd(i, { name: e.target.value })} aria-label="영역 이름" />
                <Button variant="outline" size="sm" onClick={() => upd(i, { children: [...a.children, { name: "" }] })}>세부 추가</Button>
                <Button variant="outline" size="sm" onClick={() => setTree(tree.filter((_, j) => j !== i))}>삭제</Button>
              </div>
              {a.children.map((c, k) => (
                <div key={c.id ?? `c${k}`} className="ml-6 flex gap-2">
                  <input className={INPUT} value={c.name} onChange={(e) => upd(i, { children: a.children.map((x, m) => (m === k ? { ...x, name: e.target.value } : x)) })} aria-label="세부 영역 이름" />
                  <Button variant="outline" size="sm" onClick={() => upd(i, { children: a.children.filter((_, m) => m !== k) })}>삭제</Button>
                </div>
              ))}
            </div>
          ))}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setTree([...tree, { name: "", children: [] }])}>영역 추가</Button>
            <Button variant="primary" size="sm" onClick={onSaveTree} disabled={saveAreas.isPending}>영역 저장</Button>
          </div>
        </div>
      )}

      <div className="border-t border-border dark:border-border-dark pt-3 space-y-2">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-text dark:text-white">작업별 영역</span>
          <label className="flex items-center gap-1 text-xs text-text-secondary"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />모든 말단 작업 보기</label>
        </div>
        {leaves.length === 0 ? <p className="text-xs text-text-secondary">단기 프로젝트를 먼저 정하거나 "모든 말단 작업 보기"를 켜 주세요.</p> : (
          <div className="max-h-80 overflow-auto rounded-lg border border-border dark:border-border-dark">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-border dark:divide-border-dark">
                {leaves.map((w) => (
                  <tr key={w.id}>
                    <td className="px-3 py-1 tabular-nums text-text-secondary w-20">{w.code}</td>
                    <td className="px-3 py-1 text-text dark:text-white">{w.name}</td>
                    <td className="px-3 py-1 w-56">
                      <select className={INPUT} value={assign[w.id] ?? ""} onChange={(e) => setAssign({ ...assign, [w.id]: e.target.value })} aria-label={`${w.code} 영역`}>
                        <option value="">미분류</option>
                        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Button variant="primary" size="sm" onClick={onSaveAssign} disabled={saveSettings.isPending || !options.length}>배정 저장</Button>
      </div>
    </Panel>
  );
}
