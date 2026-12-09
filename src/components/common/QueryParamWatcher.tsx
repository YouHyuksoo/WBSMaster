/**
 * @file src/components/common/QueryParamWatcher.tsx
 * @description
 * 주소의 검색 값(?id= 등)이 바뀔 때마다 알려 주는 작은 부품. 다른 화면에서 "이 항목 열기" 링크로 들어올 때 쓴다.
 *
 * 초보자 가이드:
 * 1. useSearchParams 는 Suspense 안에서만 써야 해서(Next.js) 이 부품이 Suspense 로 스스로 감싼다
 * 2. 값이 없으면 null 로 알린다
 * 3. 예: <QueryParamWatcher name="id" onChange={(id) => id && openEdit(id)} />
 */

"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";

function Watch({ name, onChange }: { name: string; onChange: (v: string | null) => void }) {
  const v = useSearchParams().get(name);
  useEffect(() => onChange(v), [v]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function QueryParamWatcher(props: { name: string; onChange: (v: string | null) => void }) {
  return <Suspense fallback={null}><Watch {...props} /></Suspense>;
}
