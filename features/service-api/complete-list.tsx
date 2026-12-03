"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { service, ServiceError } from "./client";
import { collectCursorPages } from "./cursor-pages";
import type { ServiceData, ServiceInputs } from "./contracts";

type Operation = "orgSeniors" | "orgJobs";
export function useCompleteList<K extends Operation>(
  operation: K,
  query: ServiceInputs[K]["query"],
  revision = 0,
) {
  const router = useRouter(),
    key = JSON.stringify(query || {});
  const [version, setVersion] = useState(0),
    [page, setPage] = useState(1);
  const previousKey = useRef(key);
  const [state, setState] = useState<{
    key: string;
    items: ServiceData[K]["items"] | null;
    error: string;
  }>({ key: "", items: null, error: "" });
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        if (previousKey.current !== key) setPage(1);
        previousKey.current = key;
        setState({ key, items: null, error: "" });
      }
    });
    collectCursorPages<ServiceData[K]["items"][number]>(
      async (cursor) => {
        const data = await service(operation, {
          query: {
            ...JSON.parse(key),
            limit: 100,
            ...(cursor ? { cursor } : {}),
          },
        } as ServiceInputs[K]);
        return data;
      },
      () => active,
    )
      .then((items) => {
        if (active && items)
          setState({ key, items: items as ServiceData[K]["items"], error: "" });
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ServiceError && error.status === 401)
          router.replace("/org/login");
        setState({
          key,
          items: null,
          error:
            error instanceof Error
              ? error.message
              : "목록을 불러오지 못했습니다.",
        });
      });
    return () => {
      active = false;
    };
  }, [operation, key, version, revision, router]);
  const items = state.key === key ? state.items : null;
  const total = items?.length ?? 0,
    current = Math.min(page, Math.max(1, Math.ceil(total / 10)));
  return {
    allItems: items,
    data: items
      ? {
          items: items.slice(
            (current - 1) * 10,
            current * 10,
          ) as ServiceData[K]["items"],
          total,
          nextCursor: current * 10 < total ? String(current + 1) : null,
        }
      : null,
    loading: !items && !(state.key === key && state.error),
    error: state.key === key ? state.error : "",
    refresh: () => setVersion((v) => v + 1),
    page: current,
    next: () => setPage((p) => Math.min(p + 1, Math.ceil(total / 10))),
    back: () => setPage((p) => Math.max(1, p - 1)),
  };
}
