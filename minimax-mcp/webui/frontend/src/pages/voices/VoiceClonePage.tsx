import { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2, Wand2, RotateCcw } from "lucide-react";
import { CurlCopyBlock } from "@/components/CurlCopyBlock";
import { api } from "@/lib/api";
import { webOrigin } from "@/lib/curlSnippet";
import { addModuleHistory } from "@/lib/moduleHistory";
import { useHistoryRestore } from "@/hooks/useHistoryRestore";
import { getActiveApiHost } from "@/lib/minimaxSession";

function suggestCloneVoiceId(): string {
  return `clone_voice_${Date.now()}`;
}

export default function VoiceClonePage() {
  const { data: cfg } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });
  const [sessionTick, setSessionTick] = useState(0);

  const [cloneVoiceId, setCloneVoiceId] = useState(() => suggestCloneVoiceId());
  const [cloneText, setCloneText] = useState("欢迎使用复刻音色试听。");
  const [cloneModel, setCloneModel] = useState("speech-2.8-hd");
  const [clonePromptText, setClonePromptText] = useState("");
  const [refFile, setRefFile] = useState<File | null>(null);
  const [promptAudioFile, setPromptAudioFile] = useState<File | null>(null);

  const handleReset = () => {
    setCloneVoiceId(suggestCloneVoiceId());
    setCloneText("欢迎使用复刻音色试听。");
    setCloneModel("speech-2.8-hd");
    setClonePromptText("");
    setRefFile(null);
    setPromptAudioFile(null);
  };

  const applyRestore = useCallback((p: unknown) => {
    if (!p || typeof p !== "object") return;
    const o = p as Record<string, unknown>;
    if (o.kind !== "voices") return;
    if (o.tab === "clone") {
      if (typeof o.cloneVoiceId === "string") setCloneVoiceId(o.cloneVoiceId);
      if (typeof o.cloneText === "string") setCloneText(o.cloneText);
      if (typeof o.cloneModel === "string") setCloneModel(o.cloneModel);
      if (typeof o.clonePromptText === "string") setClonePromptText(o.clonePromptText);
      setRefFile(null);
      setPromptAudioFile(null);
    }
  }, []);

  useHistoryRestore("/voices/clone", applyRestore);

  useEffect(() => {
    const onSession = () => setSessionTick((n) => n + 1);
    window.addEventListener("minimax-session-changed", onSession);
    return () => window.removeEventListener("minimax-session-changed", onSession);
  }, []);

  const pushSnapshot = useCallback(
    (title: string) => {
      addModuleHistory("/voices/clone", title, {
        kind: "voices",
        tab: "clone",
        cloneVoiceId,
        cloneText,
        cloneModel,
        clonePromptText,
      });
    },
    [cloneVoiceId, cloneText, cloneModel, clonePromptText]
  );

  const cloneMutation = useMutation({
    mutationFn: () => {
      if (!refFile) throw new Error("请选择参考音频");
      const fd = new FormData();
      fd.append("voice_id", cloneVoiceId);
      fd.append("text", cloneText);
      fd.append("model", cloneModel);
      if (clonePromptText.trim()) fd.append("prompt_text", clonePromptText.trim());
      fd.append("file", refFile);
      if (promptAudioFile) fd.append("prompt_audio", promptAudioFile);
      return api.voiceClone(fd);
    },
    onSuccess: () => {
      pushSnapshot(`复刻 · ${cloneVoiceId}`);
    },
  });

  const curlRef = useMemo(() => {
    const origin = webOrigin();
    const apiHost = getActiveApiHost();
    return `# 官方（multipart，参考音频为本地文件路径占位）
curl --request POST \\
  --url '${apiHost}/v1/voice_clone' \\
  --header 'Authorization: Bearer YOUR_API_KEY' \\
  --form 'file=@/path/to/reference.mp3' \\
  --form 'voice_id=${cloneVoiceId || "clone_voice_xxx"}' \\
  --form 'text=试听文本' \\
  --form 'model=${cloneModel}'

# 本机代理（自动带 X-Minimax-Api-Host）
curl --request POST \\
  --url '${origin}/api/voice/clone' \\
  --form 'file=@reference.mp3' \\
  --form 'voice_id=${cloneVoiceId || "clone_voice_xxx"}' \\
  --form 'text=试听文本' \\
  --form 'model=${cloneModel}'`;
  }, [cloneVoiceId, cloneText, cloneModel, sessionTick]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">音色快速复刻</h1>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          上传参考音频，创建可在 TTS 中使用的克隆音色（voice_id 需字母开头，8–256 字符）。
        </p>
        {!cfg?.api_key_configured && (
          <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
            请先在右上角配置 <strong>API Key</strong>。
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div className="space-y-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
          <section>
            <h2 className="mb-2 text-sm font-semibold text-[var(--color-fg)]">① 参考音频</h2>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[var(--color-border)] bg-[var(--color-panel-2)]/50 px-4 py-10 transition-colors hover:border-[var(--color-accent)]/50">
              <input
                type="file"
                accept="audio/*,.mp3,.m4a,.wav"
                className="hidden"
                onChange={(e) => setRefFile(e.target.files?.[0] ?? null)}
              />
              <span className="text-sm text-[var(--color-fg-muted)]">
                {refFile ? refFile.name : "点击或拖拽上传 MP3 / M4A / WAV"}
              </span>
              <span className="text-[10px] text-[var(--color-fg-muted)]">
                建议 10 秒～5 分钟、清晰干声；具体以官方文档为准
              </span>
            </label>
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">Voice ID</label>
              <div className="flex flex-wrap gap-2">
                <input
                  value={cloneVoiceId}
                  onChange={(e) => setCloneVoiceId(e.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setCloneVoiceId(suggestCloneVoiceId())}
                  className="shrink-0 rounded-md border border-[var(--color-border)] px-2 py-1.5 text-xs hover:border-[var(--color-accent)]"
                >
                  重新生成 ID
                </button>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">model</label>
              <input
                value={cloneModel}
                onChange={(e) => setCloneModel(e.target.value)}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">试听文本</label>
              <textarea
                value={cloneText}
                onChange={(e) => setCloneText(e.target.value)}
                rows={3}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">示例文本 prompt_text（可选）</label>
              <input
                value={clonePromptText}
                onChange={(e) => setClonePromptText(e.target.value)}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">示例音频 prompt_audio（可选）</label>
              <input
                type="file"
                accept="audio/*,.mp3,.m4a,.wav"
                onChange={(e) => setPromptAudioFile(e.target.files?.[0] ?? null)}
                className="text-sm"
              />
            </div>
          </section>

          {cloneMutation.error && (
            <p className="text-sm text-red-400">{(cloneMutation.error as Error).message}</p>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <button
            type="button"
            disabled={cloneMutation.isPending || !refFile}
            onClick={() => cloneMutation.mutate()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-accent)] px-4 py-3 text-sm font-medium text-[var(--color-bg)] hover:opacity-90 disabled:opacity-50"
          >
            {cloneMutation.isPending && <Loader2 size={18} className="animate-spin" />}
            <Wand2 size={18} />
            开始复刻
          </button>

          <CurlCopyBlock title="API 参考" code={curlRef} />

          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)]/50 p-3 text-xs text-[var(--color-fg-muted)]">
            <div className="mb-2 font-medium text-[var(--color-fg)]">使用提示</div>
            <ul className="list-inside list-disc space-y-1.5 leading-relaxed">
              <li>参考音频尽量无背景音乐、少混响，人声居中。</li>
              <li>克隆成功后需在语音合成中正式调用一次，才可在「音色列表」的克隆分类中稳定查询。</li>
              <li>请求走本机代理时，域名与密钥随顶栏「国内 / 海外」切换。</li>
            </ul>
          </div>
        </div>
      </div>

      {cloneMutation.data && (
        <pre className="max-h-96 overflow-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 text-xs">
          {JSON.stringify(cloneMutation.data, null, 2)}
        </pre>
      )}
    </div>
  );
}
