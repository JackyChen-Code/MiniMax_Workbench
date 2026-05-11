import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { History, Trash2, Undo2 } from "lucide-react";
import {
  clearModuleHistory,
  formatHistoryTime,
  getModuleHistory,
  removeModuleHistory,
  subscribeModuleHistory,
} from "@/lib/moduleHistory";
import { cn } from "@/lib/utils";

export default function SidebarHistoryPanel() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [tick, setTick] = useState(0);

  useEffect(() => subscribeModuleHistory(() => setTick((t) => t + 1)), []);

  const items = useMemo(() => getModuleHistory(pathname), [pathname, tick]);

  const label = useMemo(() => {
    if (pathname === "/") return "概览";
    if (pathname === "/settings") return "设置";
    if (pathname.startsWith("/voices/list")) return "音色列表";
    if (pathname.startsWith("/voices/clone")) return "音色复刻";
    if (pathname.startsWith("/voices/design")) return "音色设计";
    if (pathname === "/voices") return "音色管理";
    const seg = pathname.replace(/^\//, "") || "当前页";
    return seg;
  }, [pathname]);

  return (
    <div className="mt-2 flex min-h-0 flex-1 flex-col border-t border-[var(--color-border)] pt-2">
      <div className="mb-1 flex shrink-0 items-center justify-between px-2">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-fg-muted)]">
          <History size={12} />
          历史 · {label}
        </div>
        {items.length > 0 && (
          <button
            type="button"
            title="清空本页历史"
            onClick={() => {
              if (window.confirm("清空本页全部历史记录？")) clearModuleHistory(pathname);
            }}
            className="rounded p-0.5 text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] hover:text-red-400"
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-1 pb-2 scrollbar-thin">
        {items.length === 0 ? (
          <p className="px-2 py-2 text-[10px] leading-snug text-[var(--color-fg-muted)]">
            在本页完成调试后会自动记录，点击条目可回溯恢复。
          </p>
        ) : (
          items.map((it) => (
            <div
              key={it.id}
              className="group rounded-md border border-transparent bg-[var(--color-panel-2)]/40 px-2 py-1.5 hover:border-[var(--color-border)]"
            >
              <button
                type="button"
                title={it.title}
                onClick={() =>
                  navigate(
                    { pathname, search: `?rh=${encodeURIComponent(it.id)}` },
                    { replace: false }
                  )
                }
                className="flex w-full min-w-0 flex-col items-start text-left"
              >
                <span className="line-clamp-2 w-full text-[11px] leading-tight text-[var(--color-fg)]">
                  <Undo2 className="mr-0.5 inline size-3 shrink-0 opacity-60" />
                  {it.title}
                </span>
                <span className="mt-0.5 text-[9px] text-[var(--color-fg-muted)]">
                  {formatHistoryTime(it.at)}
                </span>
              </button>
              <button
                type="button"
                title="删除此条"
                onClick={(e) => {
                  e.stopPropagation();
                  removeModuleHistory(pathname, it.id);
                }}
                className={cn(
                  "mt-1 w-full rounded px-1 py-0.5 text-[9px] text-[var(--color-fg-muted)]",
                  "opacity-0 transition-opacity group-hover:opacity-100 hover:bg-red-500/15 hover:text-red-400"
                )}
              >
                删除
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
