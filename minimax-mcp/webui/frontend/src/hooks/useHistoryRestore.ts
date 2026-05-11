import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { findModuleHistoryEntry, hydrateModuleHistory } from "@/lib/moduleHistory";

/**
 * 从 URL `?rh=<历史项 id>` 恢复：由侧栏「回溯」写入，本 hook 消费后移除参数。
 */
export function useHistoryRestore(pathname: string, apply: (payload: unknown) => void) {
  const [searchParams, setSearchParams] = useSearchParams();
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const rh = searchParams.get("rh");

  useEffect(() => {
    if (!rh) return;
    let cancelled = false;
    void (async () => {
      await hydrateModuleHistory();
      if (cancelled) return;
      const entry = findModuleHistoryEntry(rh);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("rh");
          return next;
        },
        { replace: true }
      );
      if (entry && entry.pathname === pathname) {
        try {
          applyRef.current(entry.payload);
        } catch (e) {
          console.error("history restore failed", e);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [rh, pathname, setSearchParams]);
}
