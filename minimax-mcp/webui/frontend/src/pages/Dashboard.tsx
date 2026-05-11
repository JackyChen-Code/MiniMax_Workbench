import { useCallback, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, AlertTriangle, XCircle, Activity } from "lucide-react";
import { api } from "@/lib/api";
import { addModuleHistory } from "@/lib/moduleHistory";
import { useHistoryRestore } from "@/hooks/useHistoryRestore";

function StatusIcon({ ok }: { ok: boolean | null }) {
  if (ok === true) return <CheckCircle2 className="text-emerald-400" size={18} />;
  if (ok === false) return <XCircle className="text-red-400" size={18} />;
  return <AlertTriangle className="text-amber-400" size={18} />;
}

export default function Dashboard() {
  const health = useQuery({ queryKey: ["health"], queryFn: api.health, refetchInterval: 30_000 });
  const lastOverviewHistory = useRef(0);

  const applyRestore = useCallback((_payload: unknown) => {
    void health.refetch();
  }, [health]);

  useHistoryRestore("/", applyRestore);

  useEffect(() => {
    if (!health.data) return;
    const t = Date.now();
    if (t - lastOverviewHistory.current < 90_000) return;
    lastOverviewHistory.current = t;
    addModuleHistory("/", "概览 · 健康检查", {
      kind: "dashboard",
      api_key_configured: health.data.api_key_configured,
      api_host: health.data.api_host,
      base_url_reachable: health.data.base_url_reachable,
      auth_valid: health.data.auth_valid,
      notes: Array.isArray(health.data.notes) ? health.data.notes.slice(0, 6) : [],
    });
  }, [health.data]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">概览</h1>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          本地调试台运行状态与快捷入口（布局参考 MiniMax 解决方案站）。
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <div className="flex items-center gap-3">
            <StatusIcon ok={health.data?.api_key_configured ?? null} />
            <div>
              <div className="font-medium">API Key</div>
              <div className="text-sm text-[var(--color-fg-muted)]">
                {health.data?.api_key_configured ? "已配置" : "未配置"}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <div className="flex items-center gap-3">
            <StatusIcon ok={health.data?.base_url_reachable ?? null} />
            <div>
              <div className="font-medium">API Host</div>
              <div className="text-sm text-[var(--color-fg-muted)]">
                {health.data?.api_host || "https://api.minimax.io"}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
        <div className="mb-4 flex items-center gap-2">
          <Activity size={20} />
          <span className="font-medium">能力入口</span>
        </div>
        <p className="mb-4 text-sm text-[var(--color-fg-muted)]">
          与{" "}
          <a
            className="text-[var(--color-accent)] underline-offset-2 hover:underline"
            href="https://solutions.minimaxi.com/"
            target="_blank"
            rel="noreferrer"
          >
            MiniMax 解决方案平台
          </a>{" "}
          调试模块对齐，本地快速验证 API。
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <QuickLink href="/chat" label="文本生成" />
          <QuickLink href="/tts" label="同步语音" />
          <QuickLink href="/tts-async" label="异步语音" />
          <QuickLink href="/music" label="音乐生成" />
          <QuickLink href="/image" label="图片生成" />
          <QuickLink href="/video" label="视频生成" />
          <QuickLink href="/video-agent" label="视频 Agent" />
          <QuickLink href="/voices" label="音色管理" />
          <QuickLink href="/files" label="文件管理" />
          <QuickLink href="/settings" label="设置" />
        </div>
      </div>

      {(health.data?.notes?.length ?? 0) > 0 && (
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <div className="font-medium mb-2">提示</div>
          <ul className="space-y-1 text-sm text-[var(--color-fg-muted)]">
            {(health.data?.notes ?? []).map((n, i) => (
              <li key={i}>· {n}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function QuickLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      to={href}
      className="flex items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] px-4 py-3 text-sm text-[var(--color-fg)] transition-colors hover:border-emerald-500/40 hover:bg-[var(--color-accent-dim)] hover:text-[var(--color-accent)]"
    >
      {label}
    </Link>
  );
}