import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ChevronDown,
  Globe,
  KeyRound,
  X,
  AlertTriangle,
  Check,
  XCircle,
  Eye,
  EyeOff,
  Loader2,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api, type ConfigStatus } from "@/lib/api";
import {
  API_HOST_CN,
  API_HOST_OVERSEAS,
  PLATFORM_URL_CN,
  PLATFORM_URL_OVERSEAS,
  getRegion,
  setRegion,
  type MinimaxRegion,
} from "@/lib/minimaxSession";

function useClickOutside(ref: RefObject<HTMLDivElement | null>, onOutside: () => void) {
  const onOutsideRef = useRef(onOutside);
  onOutsideRef.current = onOutside;
  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (!ref.current || ref.current.contains(e.target as Node)) return;
      onOutsideRef.current();
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, [ref]);
}

function RegionRow({ ok, title, host }: { ok: boolean; title: string; host: string }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2.5">
      {ok ? (
        <Check size={16} className="mt-0.5 shrink-0 text-emerald-400" aria-hidden />
      ) : (
        <XCircle size={16} className="mt-0.5 shrink-0 text-amber-400" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium text-[var(--color-fg)]">{title}</div>
        <div className="mt-0.5 font-mono text-[10px] text-[var(--color-fg-muted)]">{host}</div>
      </div>
      <span className="shrink-0 text-[10px] text-[var(--color-fg-muted)]">{ok ? "已配置" : "未配置"}</span>
    </div>
  );
}

export default function MinimaxSessionControls({ cfg }: { cfg: ConfigStatus | undefined }) {
  const queryClient = useQueryClient();
  const [regionOpen, setRegionOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [region, setRegionState] = useState<MinimaxRegion>(() => getRegion());
  const regionRef = useRef<HTMLDivElement>(null);

  const refreshConfig = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["config"] });
    void queryClient.invalidateQueries({ queryKey: ["health"] });
  }, [queryClient]);

  useEffect(() => {
    const onSession = () => {
      setRegionState(getRegion());
      refreshConfig();
    };
    window.addEventListener("minimax-session-changed", onSession);
    return () => window.removeEventListener("minimax-session-changed", onSession);
  }, [refreshConfig]);

  useClickOutside(regionRef, () => setRegionOpen(false));

  const pickRegion = (r: MinimaxRegion) => {
    setRegion(r);
    setRegionState(r);
    setRegionOpen(false);
  };

  return (
    <>
      <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
        <span
          className={cn(
            "hidden text-xs sm:inline",
            cfg?.api_key_configured ? "text-emerald-400/90" : "text-amber-400/90"
          )}
        >
          {cfg?.api_key_configured ? "当前区域密钥已配置" : "当前区域未配置可用密钥"}
        </span>

        <div className="relative flex items-center gap-2" ref={regionRef}>
          <button
            type="button"
            onClick={() => setRegionOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-fg)] transition-colors hover:border-[var(--color-accent)]"
            aria-expanded={regionOpen}
            aria-haspopup="listbox"
          >
            <Globe size={14} className="text-[var(--color-accent)]" />
            <span>{region === "cn" ? "国内" : "海外"}</span>
            <ChevronDown
              size={14}
              className={cn("opacity-60 transition-transform", regionOpen && "rotate-180")}
            />
          </button>

          {regionOpen && (
            <div
              className="absolute right-0 top-full z-50 mt-1 w-[min(100vw-2rem,17rem)] rounded-md border border-[var(--color-border)] bg-[var(--color-panel)] py-1 shadow-lg"
              role="listbox"
            >
              <button
                type="button"
                role="option"
                aria-selected={region === "cn"}
                onClick={() => pickRegion("cn")}
                className={cn(
                  "flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-[var(--color-panel-2)]",
                  region === "cn" && "bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
                )}
              >
                {region === "cn" ? <Check size={14} className="mt-0.5 shrink-0" /> : <span className="w-3.5" />}
                <span>
                  <span className="font-medium">国内</span>
                  <span className="mt-0.5 block font-mono text-[10px] text-[var(--color-fg-muted)]">
                    {API_HOST_CN.replace("https://", "")}
                  </span>
                </span>
              </button>
              <button
                type="button"
                role="option"
                aria-selected={region === "overseas"}
                onClick={() => pickRegion("overseas")}
                className={cn(
                  "flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-[var(--color-panel-2)]",
                  region === "overseas" && "bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
                )}
              >
                {region === "overseas" ? (
                  <Check size={14} className="mt-0.5 shrink-0" />
                ) : (
                  <span className="w-3.5" />
                )}
                <span>
                  <span className="font-medium">海外</span>
                  <span className="mt-0.5 block font-mono text-[10px] text-[var(--color-fg-muted)]">
                    {API_HOST_OVERSEAS.replace("https://", "")}
                  </span>
                </span>
              </button>
              <div className="border-t border-[var(--color-border)] px-2 py-1.5">
                <p className="flex items-start gap-1.5 text-[10px] leading-snug text-amber-400/90">
                  <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                  切换区域会切换请求域名与使用的 .env 密钥项
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-1.5 text-xs font-medium text-[var(--color-fg)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
          >
            <KeyRound size={14} />
            API Key
          </button>
        </div>
      </div>

      {modalOpen && (
        <ApiKeyInfoModal cfg={cfg} onClose={() => setModalOpen(false)} onSaved={refreshConfig} />
      )}
    </>
  );
}

function ApiKeyInfoModal({
  cfg,
  onClose,
  onSaved,
}: {
  cfg: ConfigStatus | undefined;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [cnKey, setCnKey] = useState("");
  const [osKey, setOsKey] = useState("");
  const [showCn, setShowCn] = useState(false);
  const [showOs, setShowOs] = useState(false);

  const saveMutation = useMutation({
    mutationFn: () =>
      api.updateConfig({
        ...(cnKey.trim() ? { api_key_cn: cnKey.trim() } : {}),
        ...(osKey.trim() ? { api_key_overseas: osKey.trim() } : {}),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["config"] });
      void queryClient.invalidateQueries({ queryKey: ["health"] });
      onSaved();
      setCnKey("");
      setOsKey("");
      onClose();
    },
  });

  const clearMutation = useMutation({
    mutationFn: (which: "cn" | "os") =>
      api.updateConfig(which === "cn" ? { api_key_cn: "" } : { api_key_overseas: "" }),
    onSuccess: (_, which) => {
      if (which === "cn") setCnKey("");
      else setOsKey("");
      void queryClient.invalidateQueries({ queryKey: ["config"] });
      void queryClient.invalidateQueries({ queryKey: ["health"] });
      onSaved();
    },
  });

  const canSave = cnKey.trim().length > 0 || osKey.trim().length > 0;
  const modalBusy = saveMutation.isPending || clearMutation.isPending;

  const handleClearModalCn = () => {
    if (!window.confirm("确定清除 .env 中的 MINIMAX_API_KEY_CN？")) return;
    clearMutation.mutate("cn");
  };

  const handleClearModalOs = () => {
    if (!window.confirm("确定清除 .env 中的 MINIMAX_API_KEY_OVERSEAS？")) return;
    clearMutation.mutate("os");
  };

  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="minimax-api-modal-title"
      onClick={onClose}
    >
      <div
        className="relative min-h-[min(28rem,78vh)] max-h-[min(92vh,40rem)] w-full max-w-md overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="document"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 rounded-md p-1 text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] hover:text-[var(--color-fg)]"
          aria-label="关闭"
        >
          <X size={18} />
        </button>
        <h2 id="minimax-api-modal-title" className="pr-8 text-lg font-semibold text-[var(--color-fg)]">
          API Key（.env）
        </h2>
        <p className="mt-1 text-xs text-[var(--color-fg-muted)]">
          下面两项分别写入仓库根目录 <code className="text-[var(--color-accent)]">.env</code> 中的{" "}
          <code className="text-[var(--color-fg)]">MINIMAX_API_KEY_CN</code> 与{" "}
          <code className="text-[var(--color-fg)]">MINIMAX_API_KEY_OVERSEAS</code>
          ，与设置页、后端读取为同一文件。顶栏「国内 / 海外」决定请求域名与使用哪一项。
        </p>

        <div className="mt-3 space-y-2">
          <RegionRow
            ok={cfg?.api_key_cn_configured ?? false}
            title="国内（MINIMAX_API_KEY_CN）"
            host={API_HOST_CN}
          />
          <RegionRow
            ok={cfg?.api_key_overseas_configured ?? false}
            title="海外（MINIMAX_API_KEY_OVERSEAS）"
            host={API_HOST_OVERSEAS}
          />
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--color-fg)]">国内 API Key</label>
            <p className="mb-1.5 font-mono text-[10px] text-[var(--color-fg-muted)]">{API_HOST_CN}</p>
            <div className="flex gap-1">
              <input
                type={showCn ? "text" : "password"}
                value={cnKey}
                onChange={(e) => setCnKey(e.target.value)}
                autoComplete="off"
                placeholder={cfg?.api_key_cn_configured ? "已配置（不修改请留空）" : "粘贴国内平台密钥"}
                className="min-w-0 flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-fg)] outline-none focus:border-[var(--color-accent)]"
              />
              <button
                type="button"
                onClick={() => setShowCn((s) => !s)}
                disabled={modalBusy}
                className="shrink-0 rounded-md border border-[var(--color-border)] p-2 text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] disabled:opacity-50"
                aria-label={showCn ? "隐藏" : "显示"}
              >
                {showCn ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
              <button
                type="button"
                onClick={handleClearModalCn}
                disabled={modalBusy || !cfg?.api_key_cn_configured}
                title="清除 .env 中的国内密钥"
                className="shrink-0 rounded-md border border-[var(--color-border)] p-2 text-[var(--color-fg-muted)] hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
                aria-label="清除国内密钥"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1 text-xs font-medium text-[var(--color-fg)]">
              <Globe size={12} className="text-[var(--color-accent)]" />
              海外 API Key
            </label>
            <p className="mb-1.5 font-mono text-[10px] text-[var(--color-fg-muted)]">{API_HOST_OVERSEAS}</p>
            <div className="flex gap-1">
              <input
                type={showOs ? "text" : "password"}
                value={osKey}
                onChange={(e) => setOsKey(e.target.value)}
                autoComplete="off"
                placeholder={cfg?.api_key_overseas_configured ? "已配置（不修改请留空）" : "粘贴海外平台密钥"}
                className="min-w-0 flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-fg)] outline-none focus:border-[var(--color-accent)]"
              />
              <button
                type="button"
                onClick={() => setShowOs((s) => !s)}
                disabled={modalBusy}
                className="shrink-0 rounded-md border border-[var(--color-border)] p-2 text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] disabled:opacity-50"
                aria-label={showOs ? "隐藏" : "显示"}
              >
                {showOs ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
              <button
                type="button"
                onClick={handleClearModalOs}
                disabled={modalBusy || !cfg?.api_key_overseas_configured}
                title="清除 .env 中的海外密钥"
                className="shrink-0 rounded-md border border-[var(--color-border)] p-2 text-[var(--color-fg-muted)] hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
                aria-label="清除海外密钥"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        </div>

        <p className="mt-3 text-[10px] leading-relaxed text-[var(--color-fg-muted)]">
          保存后写入 <code className="text-[var(--color-fg)]">.env</code> 并热加载。国内与海外各用各的 Key，顶栏切换区域即切换使用的变量；仅手改{" "}
          <code className="text-[var(--color-fg)]">.env</code> 时需重启 minimax-web。
        </p>

        {(saveMutation.isError || clearMutation.isError) && (
          <p className="mt-2 text-xs text-red-400">
            {saveMutation.isError && saveMutation.error instanceof Error
              ? saveMutation.error.message
              : clearMutation.isError && clearMutation.error instanceof Error
                ? clearMutation.error.message
                : "操作失败"}
          </p>
        )}

        <div className="mt-2 flex flex-wrap gap-3 text-xs">
          <a
            href={PLATFORM_URL_CN}
            target="_blank"
            rel="noreferrer"
            className="text-[var(--color-accent)] underline-offset-2 hover:underline"
          >
            国内平台 →
          </a>
          <a
            href={PLATFORM_URL_OVERSEAS}
            target="_blank"
            rel="noreferrer"
            className="text-[var(--color-accent)] underline-offset-2 hover:underline"
          >
            海外平台 →
          </a>
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Link
            to="/settings"
            onClick={onClose}
            className="rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-4 py-2 text-sm text-[var(--color-fg)] hover:bg-[var(--color-bg)]"
          >
            更多设置
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-4 py-2 text-sm text-[var(--color-fg)] hover:bg-[var(--color-bg)]"
          >
            取消
          </button>
          <button
            type="button"
            disabled={!canSave || modalBusy}
            onClick={() => saveMutation.mutate()}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {saveMutation.isPending && <Loader2 size={16} className="animate-spin" />}
            保存到 .env
          </button>
        </div>
      </div>
    </div>
  );
}
