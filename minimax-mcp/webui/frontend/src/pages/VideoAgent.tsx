import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clapperboard, Film, Loader2, Send, Sparkles } from "lucide-react";
import { CurlCopyBlock } from "@/components/CurlCopyBlock";
import PageModuleHistory from "@/components/PageModuleHistory";
import { api } from "@/lib/api";
import { webOrigin } from "@/lib/curlSnippet";
import { addModuleHistory } from "@/lib/moduleHistory";
import { useHistoryRestore } from "@/hooks/useHistoryRestore";
import { getActiveApiHost } from "@/lib/minimaxSession";
import {
  filterTemplatesByTab,
  tabLabel,
  VIDEO_AGENT_TEMPLATE_TABS,
  VIDEO_AGENT_TEMPLATES,
  type VideoAgentTemplateDef,
  type VideoAgentTemplateTab,
} from "@/lib/videoAgentTemplates";
import {
  pickAgentFileId,
  pickAgentPlayableUrl,
  readAgentTaskStatus,
} from "@/lib/videoAgentApi";

const DOCS_OVERSEAS = "https://platform.minimax.io/docs/faq/video-agent-templates";
const DOCS_CN = "https://platform.minimaxi.com/docs/faq/video-agent-templates";

function pickTaskId(data: Record<string, unknown>): string | null {
  const direct = data.task_id;
  if (direct != null && direct !== "") return String(direct);
  const nested = data.data;
  if (nested && typeof nested === "object" && nested !== null) {
    const tid = (nested as Record<string, unknown>).task_id;
    if (tid != null && tid !== "") return String(tid);
  }
  const br = data.base_resp;
  if (br && typeof br === "object" && br !== null) {
    const tid = (br as Record<string, unknown>).task_id;
    if (tid != null && tid !== "") return String(tid);
  }
  return null;
}

function buildPayloadFromForm(
  templateId: string,
  textBlob: string,
  mediaUrl: string
): Record<string, unknown> {
  const lines = textBlob
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const text_inputs = lines.map((value) => ({ value }));
  const media_inputs = mediaUrl.trim() ? [{ value: mediaUrl.trim() }] : [];
  return { template_id: templateId, text_inputs, media_inputs };
}

function defaultJsonForTemplate(t: VideoAgentTemplateDef | undefined): string {
  if (!t) {
    return JSON.stringify(
      { template_id: "", text_inputs: [] as { value: string }[], media_inputs: [] as { value: string }[] },
      null,
      2
    );
  }
  const text_inputs = t.requiresText ? [{ value: "" }] : [];
  const media_inputs = t.requiresMedia ? [{ value: "" }] : [];
  return JSON.stringify({ template_id: t.id, text_inputs, media_inputs }, null, 2);
}

export default function VideoAgent() {
  const queryClient = useQueryClient();
  const { data: cfg } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });
  const [sessionTick, setSessionTick] = useState(0);

  const [tab, setTab] = useState<VideoAgentTemplateTab>("all");
  const [catalogId, setCatalogId] = useState<string | null>(VIDEO_AGENT_TEMPLATES[0]?.id ?? null);
  const [customTemplateId, setCustomTemplateId] = useState("");
  const [textBlob, setTextBlob] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [jsonMode, setJsonMode] = useState(false);
  const [jsonText, setJsonText] = useState(() =>
    defaultJsonForTemplate(VIDEO_AGENT_TEMPLATES[0])
  );
  const [taskId, setTaskId] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveTemplateId = (customTemplateId.trim() || catalogId || "").trim();

  const selectedMeta = useMemo(
    () => VIDEO_AGENT_TEMPLATES.find((t) => t.id === effectiveTemplateId),
    [effectiveTemplateId]
  );

  const applyRestore = useCallback((payload: unknown) => {
    if (!payload || typeof payload !== "object") return;
    const p = payload as Record<string, unknown>;
    if (p.kind !== "video-agent") return;
    if (typeof p.jsonText === "string") setJsonText(p.jsonText);
    if (typeof p.taskId === "string" || p.taskId === null)
      setTaskId((p.taskId as string | null) ?? null);
    if (typeof p.parseError === "string" || p.parseError === null)
      setParseError((p.parseError as string | null) ?? null);
    if (typeof p.textBlob === "string") setTextBlob(p.textBlob);
    if (typeof p.mediaUrl === "string") setMediaUrl(p.mediaUrl);
    if (typeof p.customTemplateId === "string") setCustomTemplateId(p.customTemplateId);
    if (typeof p.catalogId === "string" || p.catalogId === null)
      setCatalogId((p.catalogId as string | null) ?? null);
    if (p.jsonMode === true || p.jsonMode === false) setJsonMode(!!p.jsonMode);
    if (p.tab === "all" || p.tab === "fun" || p.tab === "portrait" || p.tab === "t2v" || p.tab === "commerce")
      setTab(p.tab as VideoAgentTemplateTab);
  }, []);

  useHistoryRestore("/video-agent", applyRestore);

  useEffect(() => {
    const onSession = () => setSessionTick((n) => n + 1);
    window.addEventListener("minimax-session-changed", onSession);
    return () => window.removeEventListener("minimax-session-changed", onSession);
  }, []);

  const historyPayload = useCallback(
    () => ({
      kind: "video-agent" as const,
      jsonText,
      taskId,
      parseError,
      textBlob,
      mediaUrl,
      customTemplateId,
      catalogId,
      jsonMode,
      tab,
    }),
    [jsonText, taskId, parseError, textBlob, mediaUrl, customTemplateId, catalogId, jsonMode, tab]
  );

  const createMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.videoAgentCreate(body),
    onSuccess: (data) => {
      const rec = data as Record<string, unknown>;
      const id = pickTaskId(rec);
      if (id) setTaskId(id);
      setParseError(null);
      setFormError(null);
      addModuleHistory("/video-agent", id ? `Agent · ${id}` : "视频 Agent 任务", {
        ...historyPayload(),
        taskId: id,
        parseError: null,
      });
    },
    onError: (e: Error) => {
      setParseError(e.message);
      addModuleHistory("/video-agent", `失败 · ${effectiveTemplateId || "未选模板"}`, {
        ...historyPayload(),
        taskId: null,
        parseError: e.message,
      });
    },
  });

  const { data: queryData, isFetching, refetch: refetchAgent } = useQuery({
    queryKey: ["videoAgentQuery", taskId],
    queryFn: () => api.videoAgentQuery(taskId!),
    enabled: !!taskId,
    refetchInterval: (q) => {
      const st = readAgentTaskStatus(q.state.data).toLowerCase();
      if (st === "success" || st === "fail") return false;
      return 8000;
    },
  });

  const lastArchiveSigRef = useRef("");

  useEffect(() => {
    if (!taskId || !queryData) return;
    const fid = pickAgentFileId(queryData);
    const st = readAgentTaskStatus(queryData).toLowerCase();
    if (!fid || st !== "success") return;
    const sig = `${taskId}|${fid}`;
    if (lastArchiveSigRef.current === sig) return;
    lastArchiveSigRef.current = sig;
    let cancelled = false;
    void (async () => {
      try {
        await api.videoArchive({ file_id: fid, task_id: taskId });
        if (!cancelled) void queryClient.invalidateQueries({ queryKey: ["videoLocalList"] });
      } catch {
        lastArchiveSigRef.current = "";
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [taskId, queryData, queryClient]);

  const selectCatalogTemplate = (t: VideoAgentTemplateDef) => {
    setCustomTemplateId("");
    setCatalogId(t.id);
    setTextBlob(t.requiresText ? "" : "");
    setMediaUrl("");
    setJsonText(defaultJsonForTemplate(t));
    setFormError(null);
  };

  const applyCustomId = () => {
    const v = customTemplateId.trim();
    if (!v) return;
    setCatalogId(null);
    setJsonText(JSON.stringify({ template_id: v, text_inputs: [], media_inputs: [] }, null, 2));
    setFormError(null);
  };

  const handleSubmit = () => {
    setParseError(null);
    setFormError(null);
    let body: Record<string, unknown>;
    if (jsonMode) {
      try {
        body = JSON.parse(jsonText) as Record<string, unknown>;
      } catch {
        setParseError("JSON 解析失败，请检查语法");
        return;
      }
    } else {
      if (!effectiveTemplateId) {
        setFormError("请选择模板或填写自定义模板 ID");
        return;
      }
      if (selectedMeta) {
        if (selectedMeta.requiresMedia && !mediaUrl.trim()) {
          setFormError("该模板需要上传媒体 URL（图片）");
          return;
        }
        if (selectedMeta.requiresText && !textBlob.trim()) {
          setFormError("该模板需要填写文本（可多条，每行一条）");
          return;
        }
      }
      body = buildPayloadFromForm(effectiveTemplateId, textBlob, mediaUrl);
    }
    createMutation.mutate(body);
  };

  const curlExample = useMemo(() => {
    const origin = webOrigin();
    const apiHost = getActiveApiHost();
    const hostQ = encodeURIComponent(apiHost);
    const sample = buildPayloadFromForm(
      VIDEO_AGENT_TEMPLATES[0]?.id ?? "392747428568649728",
      "示例文案",
      "https://example.com/image.jpg"
    );
    return `${JSON.stringify(sample, null, 2)}

# 官方（Bearer 与域名须与顶栏「国内/海外」一致）
curl --request POST \\
  --url '${apiHost}/v1/video_template_generation' \\
  --header 'Authorization: Bearer YOUR_API_KEY' \\
  --header 'Content-Type: application/json' \\
  --data @video-agent.json

# 本机代理（自动带 X-Minimax-Api-Host）
curl --request POST \\
  --url '${origin}/api/video-agent/create' \\
  --header 'Content-Type: application/json' \\
  --data @video-agent.json

# 查询任务
curl --request GET \\
  --url '${apiHost}/v1/query/video_template_generation?task_id=TASK_ID' \\
  --header 'Authorization: Bearer YOUR_API_KEY'

# 仅有 file_id 时经本机下载（minimax_api_host 与顶栏一致）
curl -fL -o out.mp4 \\
  '${origin}/api/file-service/content/FILE_ID?minimax_api_host=${hostQ}&filename=agent.mp4'`;
  }, [sessionTick]);

  const filtered = useMemo(() => filterTemplatesByTab(tab), [tab]);
  const statusRaw = readAgentTaskStatus(queryData);
  const resultPreviewSrc = useMemo(() => {
    if (!queryData || statusRaw.toLowerCase() !== "success") return null;
    return pickAgentPlayableUrl(queryData);
  }, [queryData, statusRaw]);
  const templatePreviewSrc = selectedMeta?.previewVideoUrl ?? null;
  const showTemplatePanel = !!selectedMeta && !resultPreviewSrc;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">视频 Agent</h1>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          使用官方{" "}
          <strong>视频模板</strong> 快速生成短片，交互对齐{" "}
          <a className="text-violet-400 underline-offset-2 hover:underline" href={DOCS_CN} target="_blank" rel="noreferrer">
            国内文档
          </a>
          {" / "}
          <a
            className="text-violet-400 underline-offset-2 hover:underline"
            href={DOCS_OVERSEAS}
            target="_blank"
            rel="noreferrer"
          >
            海外文档 · 模板列表
          </a>
          。创建与查询走本机代理时，<strong>API 域名与密钥</strong>随右上角「国内 / 海外」切换。
        </p>
        {!cfg?.api_key_configured && (
          <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
            请先在右上角配置 <strong>API Key</strong>。
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_440px] xl:grid-cols-[minmax(0,1fr)_500px] 2xl:grid-cols-[minmax(0,1fr)_560px]">
        <div className="min-w-0 space-y-6">
          <CurlCopyBlock title="curl 与官方路径参考" code={curlExample} />

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-fg)]">
                <Film size={16} className="text-violet-400" />
                选择视频模板
              </div>
              <div className="flex flex-wrap gap-1">
                {VIDEO_AGENT_TEMPLATE_TABS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      tab === id
                        ? "bg-violet-600/25 text-violet-200 ring-1 ring-violet-500/40"
                        : "bg-[var(--color-panel-2)] text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid max-h-[min(52vh,28rem)] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 scrollbar-thin">
              {filtered.map((t) => {
                const active = catalogId === t.id && !customTemplateId.trim();
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectCatalogTemplate(t)}
                    className={`flex flex-col rounded-lg border p-2.5 text-left text-[11px] transition-colors ${
                      active
                        ? "border-violet-500/60 bg-violet-500/15 ring-1 ring-violet-500/30"
                        : "border-[var(--color-border)] bg-[var(--color-panel-2)]/60 hover:border-violet-500/35"
                    }`}
                  >
                    <div className="relative mb-2 aspect-square w-full overflow-hidden rounded-md bg-black/35">
                      {t.previewVideoUrl ? (
                        <video
                          src={t.previewVideoUrl}
                          muted
                          autoPlay
                          loop
                          playsInline
                          className="pointer-events-none h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <Film className="size-9 text-[var(--color-fg-muted)] opacity-30" aria-hidden />
                        </div>
                      )}
                      {active && (
                        <span
                          className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-violet-600 text-white shadow-md"
                          aria-hidden
                        >
                          <Check size={12} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <span className="line-clamp-2 font-medium text-[var(--color-fg)]">{t.nameZh}</span>
                    <span className="mt-0.5 line-clamp-1 text-[10px] text-[var(--color-fg-muted)]">{t.nameEn}</span>
                    <span className="mt-1 font-mono text-[9px] text-violet-300/90">{t.id}</span>
                    <span className="mt-1 flex flex-wrap gap-0.5">
                      {t.requiresMedia && (
                        <span className="rounded bg-sky-500/15 px-1 py-0.5 text-[9px] text-sky-200">图</span>
                      )}
                      {t.requiresText && (
                        <span className="rounded bg-amber-500/15 px-1 py-0.5 text-[9px] text-amber-200">文</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-[var(--color-border)] pt-4">
              <div className="min-w-[12rem] flex-1">
                <label className="mb-1 block text-[11px] text-[var(--color-fg-muted)]">自定义模板 ID</label>
                <input
                  value={customTemplateId}
                  onChange={(e) => setCustomTemplateId(e.target.value)}
                  placeholder="例如 392753057216684038"
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-2 py-1.5 font-mono text-xs"
                />
              </div>
              <button
                type="button"
                onClick={applyCustomId}
                className="rounded-md border border-violet-500/40 bg-violet-600/20 px-3 py-1.5 text-xs font-medium text-violet-100 hover:bg-violet-600/30"
              >
                使用
              </button>
            </div>
            {selectedMeta && (
              <p className="mt-2 text-[11px] leading-relaxed text-[var(--color-fg-muted)]">
                <Sparkles size={12} className="mr-1 inline text-violet-400" />
                {selectedMeta.hint}
              </p>
            )}
            {!selectedMeta && effectiveTemplateId && (
              <p className="mt-2 text-[11px] text-amber-200/80">
                自定义模板：请自行对照文档确认必填的 text_inputs / media_inputs。
              </p>
            )}
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-[var(--color-fg)]">参数</span>
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[var(--color-fg-muted)]">
                <input
                  type="checkbox"
                  checked={jsonMode}
                  onChange={(e) => {
                    const on = e.target.checked;
                    if (on) {
                      if (!jsonMode) {
                        try {
                          setJsonText(
                            JSON.stringify(
                              buildPayloadFromForm(effectiveTemplateId || catalogId || "", textBlob, mediaUrl),
                              null,
                              2
                            )
                          );
                        } catch {
                          setJsonText(jsonText);
                        }
                      }
                    }
                    setJsonMode(on);
                  }}
                />
                JSON 模式（高级）
              </label>
            </div>

            {jsonMode ? (
              <textarea
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                rows={14}
                spellCheck={false}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-violet-500/50"
              />
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--color-fg-muted)]">
                    媒体 URL（图片，jpg/png/webp 公网可访问）
                    {selectedMeta?.requiresMedia ? (
                      <span className="text-amber-200/90"> · 必填</span>
                    ) : (
                      <span> · 可选</span>
                    )}
                  </label>
                  <input
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--color-fg-muted)]">
                    文本（每行一条 → text_inputs）
                    {selectedMeta?.requiresText ? (
                      <span className="text-amber-200/90"> · 至少一行</span>
                    ) : (
                      <span> · 可选</span>
                    )}
                  </label>
                  <textarea
                    value={textBlob}
                    onChange={(e) => setTextBlob(e.target.value)}
                    rows={4}
                    placeholder="例如：场景描述 或 多行多条文案"
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                  />
                </div>
                <p className="text-[10px] text-[var(--color-fg-muted)]">
                  当前 template_id：<code className="rounded bg-[var(--color-panel-2)] px-1 font-mono">{effectiveTemplateId || "—"}</code>
                </p>
              </>
            )}

            {(formError || parseError || createMutation.isError) && (
              <p className="text-sm text-red-400">
                {formError || parseError || (createMutation.error as Error)?.message}
              </p>
            )}

            <button
              type="button"
              onClick={handleSubmit}
              disabled={createMutation.isPending}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {createMutation.isPending && <Loader2 size={16} className="animate-spin" />}
              <Send size={16} />
              创建任务
            </button>

            {createMutation.data && (
              <div>
                <div className="mb-2 text-xs font-medium text-[var(--color-fg-muted)]">创建响应</div>
                <pre className="max-h-48 overflow-auto rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] p-3 text-[10px] leading-relaxed">
                  {JSON.stringify(createMutation.data, null, 2)}
                </pre>
              </div>
            )}

            <div className="border-t border-[var(--color-border)] pt-4">
              <label className="mb-1 block text-[11px] text-[var(--color-fg-muted)]">task_id（可粘贴继续查询）</label>
              <input
                value={taskId ?? ""}
                onChange={(e) => setTaskId(e.target.value.trim() || null)}
                placeholder="创建成功后自动填入"
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
              />
            </div>

            {taskId && (
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--color-fg-muted)]">
                  查询结果
                  <code className="rounded bg-[var(--color-panel-2)] px-1.5 py-0.5">{taskId}</code>
                  <button
                    type="button"
                    onClick={() => void refetchAgent()}
                    className="text-[10px] text-violet-300 underline-offset-2 hover:underline"
                  >
                    立即刷新
                  </button>
                  {isFetching && <Loader2 size={12} className="animate-spin" />}
                </div>
                <pre className="max-h-56 overflow-auto rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] p-3 text-[10px] leading-relaxed">
                  {JSON.stringify(queryData ?? {}, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 space-y-4 lg:sticky lg:top-4 lg:self-start">
          <div className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-[var(--color-fg)]">预览</span>
              {statusRaw && (
                <span className="rounded-full bg-[var(--color-panel-2)] px-2 py-0.5 text-[10px] text-[var(--color-fg-muted)]">
                  {statusRaw}
                </span>
              )}
            </div>
            {resultPreviewSrc ? (
              <div className="min-w-0 space-y-2">
                <p className="text-[10px] text-[var(--color-fg-muted)]">任务输出（video_url / 本机 file 流）</p>
                <div className="relative aspect-video w-full max-h-[min(68vh,30rem)] min-h-[12rem] overflow-hidden rounded-lg border border-[var(--color-border)] bg-black/40">
                  <video
                    key={resultPreviewSrc}
                    controls
                    playsInline
                    className="absolute inset-0 h-full w-full object-contain"
                    src={resultPreviewSrc}
                  />
                </div>
              </div>
            ) : showTemplatePanel ? (
              <div className="flex min-w-0 flex-col gap-4">
                <div className="relative aspect-video w-full max-h-[min(42vh,16rem)] min-h-[9rem] shrink-0 overflow-hidden rounded-lg border border-[var(--color-border)] bg-black/40">
                  {templatePreviewSrc ? (
                    <video
                      key={templatePreviewSrc}
                      muted
                      autoPlay
                      loop
                      playsInline
                      className="absolute inset-0 h-full w-full object-cover"
                      src={templatePreviewSrc}
                    />
                  ) : (
                    <div className="flex h-full min-h-[9rem] flex-col items-center justify-center gap-2 px-4 text-center text-[11px] text-[var(--color-fg-muted)]">
                      <Film className="size-10 opacity-35" />
                      <span>该模板暂无内置预览短片，创建任务成功后可在此播放生成结果</span>
                    </div>
                  )}
                </div>
                <div className="min-w-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)]/50 p-3 text-xs">
                  <div className="text-base font-semibold text-[var(--color-fg)]">{selectedMeta.nameZh}</div>
                  <p className="mt-2 leading-relaxed text-[var(--color-fg-muted)]">{selectedMeta.hint}</p>
                  <div className="mt-3 space-y-2 border-t border-[var(--color-border)] pt-3 text-[11px]">
                    <div>
                      <span className="text-[var(--color-fg-muted)]">模板 ID</span>
                      <div className="mt-0.5 break-all font-mono text-[10px] text-violet-300/95">{selectedMeta.id}</div>
                    </div>
                    <div>
                      <span className="text-[var(--color-fg-muted)]">分类</span>
                      <div className="mt-0.5 text-[var(--color-fg)]">{tabLabel(selectedMeta.tab)}</div>
                    </div>
                  </div>
                  {templatePreviewSrc && (
                    <p className="mt-3 text-[10px] leading-relaxed text-[var(--color-fg-muted)]">
                      示意预览与{" "}
                      <a
                        className="text-violet-400 underline-offset-2 hover:underline"
                        href="https://solutions.minimaxi.com/debug/video-agent"
                        target="_blank"
                        rel="noreferrer"
                      >
                        solutions.minimaxi.com/debug/video-agent
                      </a>{" "}
                      同源 CDN（filecdn.minimax.chat）。
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex aspect-video max-h-[min(68vh,30rem)] min-h-[12rem] flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-panel-2)] px-4 text-center text-xs text-[var(--color-fg-muted)]">
                <Clapperboard className="mb-2 size-10 opacity-40" />
                <p>请在左侧选择模板或填写自定义模板 ID</p>
                <p className="mt-2 text-[10px] leading-relaxed">
                  有官方预览短片的模板会在此自动循环播放；创建任务成功且返回 video_url 或 file_id 后优先展示生成结果
                </p>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 text-xs text-[var(--color-fg-muted)]">
            <div className="mb-2 font-medium text-[var(--color-fg)]">使用提示</div>
            <ul className="list-inside list-disc space-y-1.5 leading-relaxed">
              <li>模板卡片角标「图」「文」表示 media_inputs / text_inputs 是否通常需要填写。</li>
              <li>与官网一致：任务异步完成；轮询间隔建议 ≥8s。</li>
              <li>成功且含 file_id 时，本机会尝试写入 <code className="rounded bg-[var(--color-panel-2)] px-0.5">videos</code> 目录（与视频生成共用归档）。</li>
              <li>仅 video_url 时可直接播放；链接约 9 小时有效。</li>
            </ul>
          </div>

          <PageModuleHistory pathname="/video-agent" title="任务历史" showClear historyListMaxClass="max-h-[min(520px,58vh)]" />
        </div>
      </div>
    </div>
  );
}
