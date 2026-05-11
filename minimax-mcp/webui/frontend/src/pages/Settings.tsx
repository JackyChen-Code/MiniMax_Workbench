import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle, Loader2, Eye, EyeOff, Check, Trash2, FolderOpen } from "lucide-react";
import { api } from "@/lib/api";
import { addModuleHistory, resetModuleHistoryAfterConfigChange } from "@/lib/moduleHistory";
import { API_HOST_CN, API_HOST_OVERSEAS, getActiveApiHost } from "@/lib/minimaxSession";

export default function Settings() {
  const queryClient = useQueryClient();
  const { data: status } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });

  const [apiKeyCn, setApiKeyCn] = useState("");
  const [apiKeyOverseas, setApiKeyOverseas] = useState("");
  const [showCn, setShowCn] = useState(false);
  const [showOs, setShowOs] = useState(false);
  const [apiHost, setApiHost] = useState(() => getActiveApiHost());
  const [dataRootInput, setDataRootInput] = useState("");
  const [dataRootDirty, setDataRootDirty] = useState(false);
  const [browseBusy, setBrowseBusy] = useState(false);
  const [browseError, setBrowseError] = useState<string | null>(null);

  useEffect(() => {
    if (status == null) return;
    setDataRootInput(status.web_history_dir_raw ?? "");
    setDataRootDirty(false);
  }, [status]);

  useEffect(() => {
    const syncHostFromRegion = () => setApiHost(getActiveApiHost());
    syncHostFromRegion();
    window.addEventListener("minimax-session-changed", syncHostFromRegion);
    return () => window.removeEventListener("minimax-session-changed", syncHostFromRegion);
  }, []);

  const updateMutation = useMutation({
    mutationFn: (cfg: {
      api_key_cn?: string;
      api_key_overseas?: string;
      api_host?: string;
      web_history_dir?: string;
      data_root?: string;
    }) => api.updateConfig(cfg),
    onSuccess: (data, vars) => {
      setApiKeyCn("");
      setApiKeyOverseas("");
      queryClient.invalidateQueries({ queryKey: ["config"] });
      queryClient.invalidateQueries({ queryKey: ["health"] });
      if (vars && ("data_root" in vars || "web_history_dir" in vars)) {
        resetModuleHistoryAfterConfigChange();
      }
      addModuleHistory("/settings", "保存配置", {
        kind: "settings",
        apiHost,
        dataRoot: data.web_history_dir,
        outputDir: data.output_dir,
      });
    },
  });

  const handleSave = () => {
    const payload: {
      api_key_cn?: string;
      api_key_overseas?: string;
      api_host: string;
      web_history_dir?: string;
      data_root?: string;
    } = {
      api_host: apiHost,
    };
    if (apiKeyCn.trim()) payload.api_key_cn = apiKeyCn.trim();
    if (apiKeyOverseas.trim()) payload.api_key_overseas = apiKeyOverseas.trim();
    if (dataRootDirty) payload.data_root = dataRootInput.trim();
    updateMutation.mutate(payload);
  };

  const clearKeyMutation = useMutation({
    mutationFn: (which: "cn" | "overseas") =>
      api.updateConfig(which === "cn" ? { api_key_cn: "" } : { api_key_overseas: "" }),
    onSuccess: (_, which) => {
      if (which === "cn") setApiKeyCn("");
      else setApiKeyOverseas("");
      void queryClient.invalidateQueries({ queryKey: ["config"] });
      void queryClient.invalidateQueries({ queryKey: ["health"] });
    },
  });

  const handleClearCn = () => {
    if (!window.confirm("确定清除 .env 中的 MINIMAX_API_KEY_CN？清除后立即生效。")) return;
    clearKeyMutation.mutate("cn");
  };

  const handleClearOverseas = () => {
    if (!window.confirm("确定清除 .env 中的 MINIMAX_API_KEY_OVERSEAS？清除后立即生效。")) return;
    clearKeyMutation.mutate("overseas");
  };

  const handleBrowseDataRoot = async () => {
    setBrowseError(null);
    setBrowseBusy(true);
    try {
      const { path } = await api.browseDataRoot();
      setDataRootInput(path);
      setDataRootDirty(true);
    } catch (e) {
      setBrowseError(e instanceof Error ? e.message : String(e));
    } finally {
      setBrowseBusy(false);
    }
  };

  const keyBusy = updateMutation.isPending || clearKeyMutation.isPending;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">设置</h1>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          密钥写入仓库根目录（与 <code className="text-[var(--color-accent)]">pyproject.toml</code> 同级）的{" "}
          <code className="text-[var(--color-accent)]">.env</code>
          ，与下方保存逻辑、运行时 <code className="text-[var(--color-fg)]">MiniMaxSettings</code> 读取的是同一文件。须分别配置{" "}
          <code className="text-[var(--color-fg)]">MINIMAX_API_KEY_CN</code> 与{" "}
          <code className="text-[var(--color-fg)]">MINIMAX_API_KEY_OVERSEAS</code>；顶栏「国内 / 海外」只切换使用哪一项，无共用 Key。文本模型请在「文本生成」调试页选择。
        </p>
      </div>

      <div className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <label className="block text-sm font-medium">国内 API Key（MINIMAX_API_KEY_CN）</label>
            {status?.api_key_cn_configured ? (
              <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                <Check size={10} aria-hidden />
                .env 中已配置
              </span>
            ) : null}
          </div>
          <p className="mb-1.5 font-mono text-[10px] text-[var(--color-fg-muted)]">{API_HOST_CN}</p>
          <div className="flex gap-1">
            <input
              type={showCn ? "text" : "password"}
              name="minimax-api-key-cn"
              autoComplete="off"
              spellCheck={false}
              value={apiKeyCn}
              onChange={(e) => setApiKeyCn(e.target.value)}
              placeholder="在此输入或粘贴国内站密钥；保存时写入 .env"
              className="min-w-0 flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={() => setShowCn((v) => !v)}
              disabled={keyBusy}
              className="shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-[var(--color-fg-muted)] hover:bg-[var(--color-panel)] disabled:opacity-50"
              aria-label={showCn ? "隐藏密钥" : "显示密钥"}
            >
              {showCn ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <button
              type="button"
              onClick={handleClearCn}
              disabled={keyBusy || !status?.api_key_cn_configured}
              title="清除 .env 中的国内密钥"
              className="shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-[var(--color-fg-muted)] hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
              aria-label="清除国内密钥"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <label className="block text-sm font-medium">海外 API Key（MINIMAX_API_KEY_OVERSEAS）</label>
            {status?.api_key_overseas_configured ? (
              <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                <Check size={10} aria-hidden />
                .env 中已配置
              </span>
            ) : null}
          </div>
          <p className="mb-1.5 font-mono text-[10px] text-[var(--color-fg-muted)]">{API_HOST_OVERSEAS}</p>
          <div className="flex gap-1">
            <input
              type={showOs ? "text" : "password"}
              name="minimax-api-key-overseas"
              autoComplete="off"
              spellCheck={false}
              value={apiKeyOverseas}
              onChange={(e) => setApiKeyOverseas(e.target.value)}
              placeholder="在此输入或粘贴海外站密钥；保存时写入 .env"
              className="min-w-0 flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={() => setShowOs((v) => !v)}
              disabled={keyBusy}
              className="shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-[var(--color-fg-muted)] hover:bg-[var(--color-panel)] disabled:opacity-50"
              aria-label={showOs ? "隐藏密钥" : "显示密钥"}
            >
              {showOs ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <button
              type="button"
              onClick={handleClearOverseas}
              disabled={keyBusy || !status?.api_key_overseas_configured}
              title="清除 .env 中的海外密钥"
              className="shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-[var(--color-fg-muted)] hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
              aria-label="清除海外密钥"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>

        {clearKeyMutation.isError && (
          <p className="text-xs text-red-400">
            {clearKeyMutation.error instanceof Error ? clearKeyMutation.error.message : "清除失败"}
          </p>
        )}

        <div>
          <label className="mb-2 block text-sm font-medium">本地数据根目录</label>
          <div className="flex gap-2">
            <input
              type="text"
              spellCheck={false}
              value={dataRootInput}
              onChange={(e) => {
                setDataRootInput(e.target.value);
                setDataRootDirty(true);
              }}
              placeholder="data"
              className="min-w-0 flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-sm placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              title="打开本机文件夹选择（需从 127.0.0.1 或 localhost 访问）"
              disabled={keyBusy || browseBusy}
              onClick={() => void handleBrowseDataRoot()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm text-[var(--color-fg-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] disabled:opacity-50"
            >
              {browseBusy ? <Loader2 size={16} className="animate-spin" /> : <FolderOpen size={16} />}
              浏览
            </button>
          </div>
          {browseError && <p className="mt-1 text-xs text-amber-400/95">{browseError}</p>}
          <p className="mt-1 text-xs leading-relaxed text-[var(--color-fg-muted)]">
            对应 <code className="text-[var(--color-fg)]">MINIMAX_WEB_HISTORY_DIR</code> 与{" "}
            <code className="text-[var(--color-fg)]">MINIMAX_OUTPUT_DIR</code>（自动为「根目录/artifacts」）。默认仓库下{" "}
            <code className="text-[var(--color-fg)]">data</code>：历史为{" "}
            <code className="text-[var(--color-fg)]">web_module_history.json</code>，生成物在{" "}
            <code className="text-[var(--color-fg)]">artifacts</code> 下并预建{" "}
            <code className="text-[var(--color-fg)]">tts</code>、<code className="text-[var(--color-fg)]">tts_async</code>、
            <code className="text-[var(--color-fg)]">videos</code> 等子目录。清空并保存可删 .env 中两项并恢复默认。仅在本项有改动时提交。点「浏览」在本机打开系统选文件夹（请用{" "}
            <code className="text-[var(--color-fg)]">http://127.0.0.1</code> 或 <code className="text-[var(--color-fg)]">localhost</code>{" "}
            访问本页；无图形环境时请手填路径）。
          </p>
          {status && (
            <div className="mt-2 space-y-0.5 rounded-md border border-[var(--color-border)] bg-[var(--color-panel)] p-2 font-mono text-[10px] leading-snug text-[var(--color-fg-muted)]">
              <div>
                <span className="text-[var(--color-fg-muted)]">数据根：</span>
                {status.web_history_dir}
              </div>
              <div>
                <span className="text-[var(--color-fg-muted)]">生成物根 (artifacts)：</span>
                {status.output_dir}
              </div>
              <div>
                <span className="text-[var(--color-fg-muted)]">历史 JSON：</span>
                {status.web_history_file}
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium">API Host（MINIMAX_API_HOST）</label>
          <input
            type="text"
            readOnly
            value={apiHost}
            aria-readonly="true"
            className="w-full cursor-default rounded-md border border-[var(--color-border)] bg-[var(--color-panel)] px-3 py-2 font-mono text-sm text-[var(--color-fg-muted)] focus:outline-none"
          />
          <p className="mt-1 text-xs text-[var(--color-fg-muted)]">
            与顶栏「国内 / 海外」联动：选国内时为 <code className="text-[var(--color-fg)]">api.minimaxi.com</code>，选海外时为{" "}
            <code className="text-[var(--color-fg)]">api.minimax.io</code>。保存配置会把当前值写入 <code className="text-[var(--color-fg)]">.env</code> 的{" "}
            <code className="text-[var(--color-fg)]">MINIMAX_API_HOST</code>，便于 stdio MCP 等与顶栏区域一致。
          </p>
        </div>

        <div className="flex items-center gap-4 pt-4">
          <button
            onClick={handleSave}
            disabled={keyBusy}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
          >
            {updateMutation.isPending && <Loader2 size={16} className="animate-spin" />}
            保存配置
          </button>

          {updateMutation.isSuccess && (
            <span className="flex items-center gap-1 text-sm text-emerald-400">
              <CheckCircle2 size={16} />
              配置已保存
            </span>
          )}

          {updateMutation.isError && (
            <span className="flex items-center gap-1 text-sm text-red-400">
              <XCircle size={16} />
              保存失败
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
