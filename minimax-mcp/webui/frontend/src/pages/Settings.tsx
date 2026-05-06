import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { api, ConfigStatus } from "@/lib/api";

export default function Settings() {
  const queryClient = useQueryClient();
  const { data: status } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });

  const [apiKey, setApiKey] = useState("");
  const [apiHost, setApiHost] = useState(status?.api_host || "https://api.minimax.io");
  const [defaultModel, setDefaultModel] = useState(status?.default_text_model || "MiniMax-M2.7");

  const updateMutation = useMutation({
    mutationFn: (cfg: { api_key?: string; api_host?: string; default_text_model?: string }) =>
      api.updateConfig(cfg),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["config"] });
      queryClient.invalidateQueries({ queryKey: ["health"] });
    },
  });

  const handleSave = () => {
    updateMutation.mutate({
      api_key: apiKey || undefined,
      api_host: apiHost,
      default_text_model: defaultModel,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">设置</h1>
        <p className="text-sm text-[var(--color-fg-muted)]">
          配置 MiniMax API Key 和其他参数
        </p>
      </div>

      <div className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
        <div>
          <label className="block text-sm font-medium mb-2">API Key</label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={status?.api_key_configured ? "已配置（不修改请留空）" : "请输入 API Key"}
            className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="mt-1 text-xs text-[var(--color-fg-muted)]">
            从 platform.minimax.io/user-center/payment/token-plan 获取
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">API Host</label>
          <input
            type="text"
            value={apiHost}
            onChange={(e) => setApiHost(e.target.value)}
            className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">默认文本模型</label>
          <select
            value={defaultModel}
            onChange={(e) => setDefaultModel(e.target.value)}
            className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="MiniMax-M2.7">MiniMax-M2.7</option>
            <option value="MiniMax-M2.5">MiniMax-M2.5</option>
            <option value="MiniMax-M2.1">MiniMax-M2.1</option>
            <option value="MiniMax-M2">MiniMax-M2</option>
          </select>
        </div>

        <div className="flex items-center gap-4 pt-4">
          <button
            onClick={handleSave}
            disabled={updateMutation.isPending}
            className="flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium transition-colors hover:bg-blue-700 disabled:opacity-50"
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