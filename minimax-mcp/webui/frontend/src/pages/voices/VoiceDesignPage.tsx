import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BookmarkPlus, Copy, Download, Loader2, RotateCcw, Sparkles, Trash2, Volume2 } from "lucide-react";
import { CurlCopyBlock } from "@/components/CurlCopyBlock";
import { api } from "@/lib/api";
import { webOrigin } from "@/lib/curlSnippet";
import { addModuleHistory } from "@/lib/moduleHistory";
import { useHistoryRestore } from "@/hooks/useHistoryRestore";
import { getActiveApiHost } from "@/lib/minimaxSession";
import { VOICE_DESIGN_TEMPLATES } from "@/lib/voiceDesignTemplates";
import { parseVoiceDesignResult, summarizeVoiceDesignForDisplay } from "@/lib/voiceDesignPlayback";
import {
  loadSavedVoiceDesigns,
  removeSavedVoiceDesign,
  saveVoiceDesignEntry,
  type SavedVoiceDesign,
} from "@/lib/voiceDesignSaved";

export default function VoiceDesignPage() {
  const { data: cfg } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });
  const [sessionTick, setSessionTick] = useState(0);

  const [designPrompt, setDesignPrompt] = useState("温和、清晰的旁白女声，语速适中，标准普通话。");
  const [designPreview, setDesignPreview] = useState("欢迎使用 MiniMax 音色设计能力。");
  const [designVoiceId, setDesignVoiceId] = useState("");
  const [designModel, setDesignModel] = useState("speech-02-hd");
  const [watermark, setWatermark] = useState(false);

  const [audioSrc, setAudioSrc] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [trialMime, setTrialMime] = useState("audio/mpeg");
  const [savedList, setSavedList] = useState<SavedVoiceDesign[]>(() => loadSavedVoiceDesigns());
  const blobUrlRef = useRef<string | null>(null);

  const handleReset = () => {
    revokeBlobUrl();
    setDesignPrompt("温和、清晰的旁白女声，语速适中，标准普通话。");
    setDesignPreview("欢迎使用 MiniMax 音色设计能力。");
    setDesignVoiceId("");
    setDesignModel("speech-02-hd");
    setWatermark(false);
    setAudioSrc(null);
    setPlaybackError(null);
    setTrialMime("audio/mpeg");
  };

  const revokeBlobUrl = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  }, []);

  const applyRestore = useCallback((p: unknown) => {
    if (!p || typeof p !== "object") return;
    const o = p as Record<string, unknown>;
    if (o.kind !== "voices") return;
    if (o.tab === "design") {
      revokeBlobUrl();
      setAudioSrc(null);
      setPlaybackError(null);
      setTrialMime("audio/mpeg");
      if (typeof o.designPrompt === "string") setDesignPrompt(o.designPrompt);
      if (typeof o.designPreview === "string") setDesignPreview(o.designPreview);
      if (typeof o.designModel === "string") setDesignModel(o.designModel);
      if (typeof o.designVoiceId === "string") setDesignVoiceId(o.designVoiceId);
      if (o.watermark === true || o.watermark === false) setWatermark(!!o.watermark);
    }
  }, [revokeBlobUrl]);

  useHistoryRestore("/voices/design", applyRestore);

  useEffect(() => {
    const onSession = () => setSessionTick((n) => n + 1);
    window.addEventListener("minimax-session-changed", onSession);
    return () => window.removeEventListener("minimax-session-changed", onSession);
  }, []);

  useEffect(() => () => revokeBlobUrl(), [revokeBlobUrl]);

  const pushSnapshot = useCallback(
    (title: string) => {
      addModuleHistory("/voices/design", title, {
        kind: "voices",
        tab: "design",
        designPrompt,
        designPreview,
        designModel,
        designVoiceId,
        watermark,
      });
    },
    [designPrompt, designPreview, designModel, designVoiceId, watermark]
  );

  const designMutation = useMutation({
    mutationFn: () =>
      api.voiceDesign({
        prompt: designPrompt,
        preview_text: designPreview,
        model: designModel,
        ...(designVoiceId.trim() ? { voice_id: designVoiceId.trim() } : {}),
      }),
    onMutate: () => {
      revokeBlobUrl();
      setAudioSrc(null);
      setPlaybackError(null);
      setTrialMime("audio/mpeg");
    },
    onSuccess: (data) => {
      pushSnapshot(`设计 · ${designPrompt.slice(0, 24)}`);
      const parsed = parseVoiceDesignResult(data);
      if (parsed.error) {
        setPlaybackError(parsed.error);
        setAudioSrc(null);
        return;
      }
      setTrialMime(parsed.mime);
      if (parsed.audioSrc?.startsWith("blob:")) {
        blobUrlRef.current = parsed.audioSrc;
      } else {
        blobUrlRef.current = null;
      }
      setAudioSrc(parsed.audioSrc);
    },
    onError: (err: Error) => {
      setPlaybackError(err.message);
      setAudioSrc(null);
    },
  });

  const lastResult = designMutation.data as Record<string, unknown> | undefined;
  const previewHint =
    lastResult && typeof lastResult === "object"
      ? JSON.stringify(summarizeVoiceDesignForDisplay(lastResult), null, 2)
      : null;

  const lastVoiceId = useMemo(() => {
    const v = lastResult?.voice_id;
    return typeof v === "string" && v.trim() ? v.trim() : null;
  }, [lastResult]);

  const downloadFileName = useMemo(() => {
    const base = lastVoiceId ? `voice-trial-${lastVoiceId}` : "voice-trial";
    const ext = trialMime.includes("wav") ? "wav" : "mp3";
    return `${base}.${ext}`;
  }, [lastVoiceId, trialMime]);

  const handleSaveVoice = useCallback(() => {
    if (!lastVoiceId) return;
    setSavedList(
      saveVoiceDesignEntry({
        voiceId: lastVoiceId,
        prompt: designPrompt,
        previewText: designPreview,
        model: designModel,
      })
    );
  }, [lastVoiceId, designPrompt, designPreview, designModel]);

  const handleCopyVoiceId = useCallback(async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
    } catch {
      /* ignore */
    }
  }, []);

  const curlRef = useMemo(() => {
    const origin = webOrigin();
    const apiHost = getActiveApiHost();
    return `# 官方 POST /v1/voice_design（请求体字段以文档为准）
curl --request POST \\
  --url '${apiHost}/v1/voice_design' \\
  --header 'Authorization: Bearer YOUR_API_KEY' \\
  --header 'Content-Type: application/json' \\
  --data '{"model":"speech-02-hd","prompt":"温和清晰的女声旁白","preview_text":"您好，这是试听。"}'

# 本机代理
curl --request POST \\
  --url '${origin}/api/voice/design' \\
  --header 'Content-Type: application/json' \\
  --data @voice-design.json`;
  }, [sessionTick]);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">音色设计</h1>
          <button
            type="button"
            onClick={handleReset}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-panel)] px-3 py-1.5 text-xs font-medium text-[var(--color-fg-muted)] hover:border-red-500/40 hover:text-red-400 transition-colors"
            title="重置所有内容"
          >
            <RotateCcw size={14} />
            重置
          </button>
        </div>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          通过文字描述生成个性化音色；成功返回后可在此试听 hex 试听音频、下载文件，并将 voice_id 保存到本机列表以便在 TTS 中填入。
        </p>
        {!cfg?.api_key_configured && (
          <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
            请先在右上角配置 <strong>API Key</strong>。
          </p>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-3">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
            <h2 className="mb-3 text-sm font-semibold text-[var(--color-fg)]">音色模板</h2>
            <div className="max-h-[min(52vh,22rem)] space-y-2 overflow-y-auto pr-1 scrollbar-thin">
              {VOICE_DESIGN_TEMPLATES.map((t) => (
                <button
                  key={t.title}
                  type="button"
                  onClick={() => setDesignPrompt(t.prompt)}
                  className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)]/60 px-3 py-2 text-left text-xs transition-colors hover:border-violet-500/40"
                >
                  <div className="font-medium text-[var(--color-fg)]">{t.title}</div>
                  <p className="mt-1 line-clamp-3 text-[10px] leading-relaxed text-[var(--color-fg-muted)]">{t.prompt}</p>
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 text-xs text-[var(--color-fg-muted)]">
            <h2 className="mb-2 text-sm font-semibold text-[var(--color-fg)]">设计技巧</h2>
            <ul className="list-inside list-disc space-y-1.5 leading-relaxed">
              <li>写明性别、年龄段、语气与使用场景（如有声书、广告、客服）。</li>
              <li>可补充语种、口音与语速偏好。</li>
              <li>试听文本尽量贴近真实调用内容，便于判断音色是否合适。</li>
            </ul>
          </div>
        </div>

        <div className="space-y-4 xl:col-span-5">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
            <h2 className="mb-4 text-sm font-semibold text-[var(--color-fg)]">音色配置</h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">音色描述（必填）</label>
                <textarea
                  value={designPrompt}
                  onChange={(e) => setDesignPrompt(e.target.value)}
                  rows={5}
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">试听文本 preview_text（必填）</label>
                <textarea
                  value={designPreview}
                  onChange={(e) => setDesignPreview(e.target.value)}
                  rows={3}
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                />
                <p className="mt-1 text-[10px] text-amber-200/80">试听将按官方计费规则消耗字符额度，请以账单为准。</p>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">自定义 Voice ID（可选）</label>
                <input
                  value={designVoiceId}
                  onChange={(e) => setDesignVoiceId(e.target.value)}
                  placeholder="留空则由平台分配"
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">model</label>
                <input
                  value={designModel}
                  onChange={(e) => setDesignModel(e.target.value)}
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--color-fg-muted)]">
                <input type="checkbox" checked={watermark} onChange={(e) => setWatermark(e.target.checked)} />
                添加 AI 音频水印（当前仅记录选项，是否透传以后端/SDK 支持为准）
              </label>
              {designMutation.error || playbackError ? (
                <p className="text-sm text-red-400">
                  {(designMutation.error as Error | undefined)?.message ?? playbackError}
                </p>
              ) : null}
              <button
                type="button"
                disabled={designMutation.isPending || !designPrompt.trim() || !designPreview.trim()}
                onClick={() => designMutation.mutate()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-3 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-50"
              >
                {designMutation.isPending && <Loader2 size={18} className="animate-spin" />}
                <Sparkles size={18} />
                生成音色
              </button>
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4 xl:col-span-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
            <h2 className="mb-2 text-sm font-semibold text-[var(--color-fg)]">预览 / 结果</h2>
            {audioSrc ? (
              <div className="mb-3 space-y-2">
                <audio key={audioSrc} controls src={audioSrc} className="w-full" preload="metadata" />
                <div className="flex flex-wrap gap-2">
                  <a
                    href={audioSrc}
                    download={downloadFileName}
                    className="inline-flex flex-1 min-w-[7rem] items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-xs font-medium text-[var(--color-fg)] hover:border-violet-500/40"
                  >
                    <Download className="size-3.5 shrink-0" />
                    下载试听
                  </a>
                  <button
                    type="button"
                    disabled={!lastVoiceId}
                    onClick={handleSaveVoice}
                    className="inline-flex flex-1 min-w-[7rem] items-center justify-center gap-1.5 rounded-lg bg-violet-600/90 px-3 py-2 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-45"
                  >
                    <BookmarkPlus className="size-3.5 shrink-0" />
                    保存此音色
                  </button>
                </div>
                {lastVoiceId ? (
                  <p className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--color-fg-muted)]">
                    <span>
                      voice_id：
                      <code className="rounded bg-black/25 px-1 py-0.5 font-mono text-[var(--color-fg)]">
                        {lastVoiceId}
                      </code>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyVoiceId(lastVoiceId)}
                      className="inline-flex items-center gap-0.5 rounded border border-[var(--color-border)] px-1.5 py-0.5 text-[10px] hover:border-violet-500/40"
                    >
                      <Copy className="size-3" />
                      复制
                    </button>
                  </p>
                ) : null}
                <p className="text-[10px] leading-relaxed text-[var(--color-fg-muted)]">
                  「保存此音色」将 voice_id 与描述记入本机浏览器，便于在同步语音等页面手动填入；不会上传到你的 MiniMax
                  账户（账户侧音色以官方接口为准）。
                </p>
              </div>
            ) : lastResult && lastVoiceId && playbackError ? (
              <p className="mb-2 text-xs text-amber-200/90">
                已生成 voice_id，但无法解析试听音频：{playbackError}。可复制 voice_id 到 TTS 使用。
              </p>
            ) : null}
            <div className="flex min-h-[6rem] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-panel-2)]/50 px-3 py-4 text-center text-xs text-[var(--color-fg-muted)]">
              {!audioSrc && !previewHint ? (
                <>
                  <Volume2 className="size-10 opacity-30" />
                  <p>填写音色描述与试听文本后点击「生成音色」，成功后可在此试听、下载并保存 voice_id。</p>
                </>
              ) : previewHint ? (
                <>
                  {!audioSrc ? <Volume2 className="size-8 opacity-25" /> : null}
                  <pre className="max-h-56 w-full overflow-auto text-left text-[10px] leading-relaxed text-[var(--color-fg)]">
                    {previewHint}
                  </pre>
                </>
              ) : (
                <Volume2 className="size-10 opacity-30" />
              )}
            </div>
          </div>
          {savedList.length > 0 ? (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
              <h2 className="mb-2 text-sm font-semibold text-[var(--color-fg)]">已保存的设计音色</h2>
              <p className="mb-2 text-[10px] text-[var(--color-fg-muted)]">仅存于本机浏览器，最多保留 50 条。</p>
              <ul className="max-h-48 space-y-2 overflow-y-auto pr-1 text-xs">
                {savedList.map((s) => (
                  <li
                    key={s.voiceId}
                    className="flex flex-col gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)]/50 px-2 py-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <code className="break-all font-mono text-[10px] text-[var(--color-fg)]">{s.voiceId}</code>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          title="复制 voice_id"
                          onClick={() => void handleCopyVoiceId(s.voiceId)}
                          className="rounded p-1 text-[var(--color-fg-muted)] hover:bg-black/20 hover:text-[var(--color-fg)]"
                        >
                          <Copy className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          title="删除"
                          onClick={() => setSavedList(removeSavedVoiceDesign(s.voiceId))}
                          className="rounded p-1 text-[var(--color-fg-muted)] hover:bg-red-500/15 hover:text-red-300"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="line-clamp-2 text-[10px] text-[var(--color-fg-muted)]">{s.prompt}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <CurlCopyBlock title="API 参考" code={curlRef} />
        </div>
      </div>
    </div>
  );
}
