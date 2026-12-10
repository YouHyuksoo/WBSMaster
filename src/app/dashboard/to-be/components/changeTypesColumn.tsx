/**
 * @file src/app/dashboard/to-be/components/changeTypesColumn.tsx
 * @description 다른 목록(기능추적표 · 요구사항관리)에 붙이는 "변화유형" 칼럼. TO-BE 변화 유형을 배지로 보여 준다.
 *
 * 초보자 가이드:
 * 1. 행에 changeTypes(목록 API 가 TO-BE 에서 찾아 붙인 값)가 있어야 한다. 화면에서 입력하지 않는다
 * 2. 여러 개면 모두 보이고, 칼럼 필터는 그중 하나라도 맞으면 보인다
 * 3. 비어 있으면 "-" — 연결된 TO-BE 업무가 없다는 뜻
 */
import type { ColumnDef } from "@tanstack/react-table";
import { Icon } from "@/components/ui";
import { CHANGE_TYPE_CONFIG, type ToBeItem } from "../types";

type ChangeType = ToBeItem["changeType"];

export function changeTypesColumn<T extends { changeTypes?: ChangeType[] }>(emptyTitle: string): ColumnDef<T, unknown> {
  return {
    id: "changeTypes", header: "변화유형", size: 120, minSize: 100,
    accessorFn: (item) => (item.changeTypes ?? []).map((t) => CHANGE_TYPE_CONFIG[t].label).join(" · "),
    filterFn: (row, id, value) => !value || String(row.getValue(id)).split(" · ").includes(String(value)),
    meta: { filterType: "select", filterPlaceholder: "변화유형 전체",
      filterOptions: Object.values(CHANGE_TYPE_CONFIG).map(({ label }) => ({ value: label, label })) },
    cell: ({ row }) => {
      const types = row.original.changeTypes ?? [];
      if (!types.length) return <span className="text-text-secondary text-xs" title={emptyTitle}>-</span>;
      return <div className="flex gap-1">{types.map((t) => <span key={t} className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs ${CHANGE_TYPE_CONFIG[t].className}`}><Icon name={CHANGE_TYPE_CONFIG[t].icon} size="xs" />{CHANGE_TYPE_CONFIG[t].label}</span>)}</div>;
    },
  };
}
