import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, AlertTriangle, XCircle, Activity } from "lucide-react";
import { api } from "@/lib/api";

function StatusIcon({ ok }: { ok: boolean | null }) {
  if (ok === true) return <CheckCircle2 className="text-emerald-400" size={18} />;
  if (ok === false) return <XCircle className="text-red-400" size={18} />;
  return <AlertTriangle className="text-amber-400" size={18} />;
}

export default function Dashboard() {
  const health = useQuery({ queryKey: ["health"], queryFn: api.health, refetchInterval: 30_000 });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">概览</h1>
        <p className="text-sm text-[var(--color-fg-muted)]">
          minimax-mcp 健康状态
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
        <div className="flex items-center gap-2 mb-4">
          <Activity size={20} />
          <span className="font-medium">快速链接</span>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <QuickLink href="/chat" label="文本对话" />
          <QuickLink href="/tts" label="语音合成" />
          <QuickLink href="/image" label="图像生成" />
          <QuickLink href="/video" label="视频生成" />
          <QuickLink href="/music" label="音乐生成" />
          <QuickLink href="/settings" label="配置" />
        </div>
      </div>

      {(health.data?.notes?.length ?? 0) > 0 && (
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <div className="font-medium mb-2">提示</div>
          <ul className="space-y-1 text-sm text-[var(--color-fg-muted)]">
            {health.data?.notes.map((n, i) => (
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
    <a
      href={href}
      className="flex items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-4 py-3 text-sm transition-colors hover:border-[var(--color-fg-muted)]"
    >
      {label}
    </a>
  );
}