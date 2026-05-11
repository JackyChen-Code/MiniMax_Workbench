import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Video as VideoIcon, Clapperboard, RotateCcw } from "lucide-react";
import { ModelSelect } from "@/components/ModelSelect";
import { CurlCopyBlock } from "@/components/CurlCopyBlock";
import PageModuleHistory from "@/components/PageModuleHistory";
import { api } from "@/lib/api";
import { VIDEO_MODELS } from "@/lib/pricingModels";
import { webOrigin } from "@/lib/curlSnippet";
import { addModuleHistory, patchModuleHistoryVideoByTaskId } from "@/lib/moduleHistory";
import { useHistoryRestore } from "@/hooks/useHistoryRestore";
import { insertAtCursor } from "@/lib/speechUi";
import {
  buildVideoGeneratePayload,
  validateVideoForm,
  videoModeLabel,
  type VideoGenMode,
  type VideoGenFormState,
} from "@/lib/videoGenPayload";
import {
  classifyVideoQueryStatus,
  pickVideoFileId,
  readVideoStatus,
} from "@/lib/videoApiResponse";
import { fileServiceContentUrl } from "@/lib/fileServiceUrls";
import { getActiveApiHost } from "@/lib/minimaxSession";

const VIDEO_PROMPT_MAX = 2000;

const CAMERA_TAGS: { label: string; tag: string }[] = [
  { label: "左移", tag: "[左移]" },
  { label: "右移", tag: "[右移]" },
  { label: "上移", tag: "[上移]" },
  { label: "下移", tag: "[下移]" },
  { label: "推进", tag: "[推进]" },
  { label: "拉远", tag: "[拉远]" },
  { label: "上拉", tag: "[上拉]" },
  { label: "下摇", tag: "[下摇]" },
  { label: "左摇", tag: "[左摇]" },
  { label: "右摇", tag: "[右摇]" },
  { label: "推近", tag: "[推近]" },
  { label: "变焦", tag: "[变焦]" },
];

const MODES: { id: VideoGenMode; title: string; desc: string }[] = [
  { id: "t2v", title: "文生视频", desc: "根据文本描述生成视频" },
  { id: "i2v", title: "图生视频", desc: "首帧图 + 文本描述" },
  { id: "start_end", title: "首尾帧", desc: "首帧与尾帧图 + 过渡描述" },
  { id: "subject", title: "主体参考", desc: "人物参考图 + 描述，保持面部一致" },
];

function pickTaskIdFromCreate(data: Record<string, unknown>): string | null {
  const t = data.task_id;
  if (t != null && t !== "") return String(t);
  const d = data.data;
  if (d && typeof d === "object" && d !== null) {
    const tid = (d as Record<string, unknown>).task_id;
    if (tid != null && tid !== "") return String(tid);
  }
  return null;
}

function videoHistoryPayload(s: VideoGenFormState, taskId: string | null): Record<string, unknown> {
  return {
    kind: "video",
    mode: s.mode,
    prompt: s.prompt,
    model: s.model,
    duration: s.duration,
    resolution: s.resolution,
    firstFrameImage: s.firstFrameImage,
    lastFrameImage: s.lastFrameImage,
    subjectRefImages: s.subjectRefImages,
    taskId,
  };
}

export default function Video() {
  const queryClient = useQueryClient();
  const { data: cfg } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const lastHistoryPatchRef = useRef<string | null>(null);
  const lastArchiveAttemptRef = useRef<string | null>(null);
  const prevModeRef = useRef<VideoGenMode | null>(null);
  const [sessionTick, setSessionTick] = useState(0);

  const [mode, setMode] = useState<VideoGenMode>("t2v");
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("MiniMax-Hailuo-2.3");
  const [duration, setDuration] = useState(6);
  const [resolution, setResolution] = useState("768P");
  const [firstFrameImage, setFirstFrameImage] = useState("");
  const [lastFrameImage, setLastFrameImage] = useState("");
  const [subjectRefImages, setSubjectRefImages] = useState("");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const snapshot = useCallback(
    (): VideoGenFormState => ({
      mode,
      prompt,
      model,
      duration,
      resolution,
      firstFrameImage,
      lastFrameImage,
      subjectRefImages,
    }),
    [mode, prompt, model, duration, resolution, firstFrameImage, lastFrameImage, subjectRefImages]
  );

  useEffect(() => {
    const prev = prevModeRef.current;
    if (prev !== null && prev !== mode) {
      if (mode === "subject") setModel("S2V-01");
      else if (mode === "start_end") setModel("MiniMax-Hailuo-02");
      else if (prev === "subject") setModel("MiniMax-Hailuo-2.3");
    }
    prevModeRef.current = mode;
  }, [mode]);

  const applyRestore = useCallback((payload: unknown) => {
    if (!payload || typeof payload !== "object") return;
    const p = payload as Record<string, unknown>;
    if (p.kind !== "video") return;
    const m = p.mode;
    if (m === "t2v" || m === "i2v" || m === "start_end" || m === "subject") setMode(m);
    if (typeof p.prompt === "string") setPrompt(p.prompt);
    if (typeof p.model === "string") setModel(p.model);
    if (typeof p.duration === "number") setDuration(p.duration);
    if (typeof p.resolution === "string") setResolution(p.resolution);
    if (typeof p.firstFrameImage === "string") setFirstFrameImage(p.firstFrameImage);
    if (typeof p.lastFrameImage === "string") setLastFrameImage(p.lastFrameImage);
    if (typeof p.subjectRefImages === "string") setSubjectRefImages(p.subjectRefImages);
    if (typeof p.taskId === "string" && p.taskId) setTaskId(p.taskId);
    else if (p.taskId === null || p.taskId === "") setTaskId(null);
  }, []);

  useHistoryRestore("/video", applyRestore);

  useEffect(() => {
    const onSession = () => setSessionTick((n) => n + 1);
    window.addEventListener("minimax-session-changed", onSession);
    return () => window.removeEventListener("minimax-session-changed", onSession);
  }, []);

  useEffect(() => {
    lastHistoryPatchRef.current = null;
    lastArchiveAttemptRef.current = null;
  }, [taskId]);

  const videoMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.video(body),
    onSuccess: (data) => {
      const rec = data as Record<string, unknown>;
      const id = pickTaskIdFromCreate(rec);
      if (id) setTaskId(id);
      setFormError(null);
      const snap = snapshot();
      addModuleHistory(
        "/video",
        (snap.prompt || videoModeLabel(snap.mode)).slice(0, 36) || "视频任务",
        videoHistoryPayload(snap, id)
      );
    },
    onError: (e: Error) => {
      setFormError(e.message);
      addModuleHistory("/video", `失败 · ${prompt.slice(0, 20)}`, {
        ...videoHistoryPayload(snapshot(), null),
        parseError: e.message,
      });
    },
  });

  const { data: queryData, isFetching, refetch: refetchVideo } = useQuery({
    queryKey: ["videoQuery", taskId],
    queryFn: () => api.videoQuery(taskId!),
    enabled: !!taskId,
    refetchInterval: (q) => {
      const st = readVideoStatus(q.state.data);
      if (st === "Success" || st === "Fail") return false;
      return 10_000;
    },
  });

  useEffect(() => {
    if (!taskId || queryData == null) return;
    const cls = classifyVideoQueryStatus(queryData);
    const fid = pickVideoFileId(queryData);
    const sig = `${taskId}|${fid ?? ""}|${cls.progress}|${cls.displayLabel}`;
    if (lastHistoryPatchRef.current === sig) return;
    lastHistoryPatchRef.current = sig;
    const patch: Record<string, unknown> = {
      lastQueryProgress: cls.progress,
      lastQueryStatusRaw: cls.displayLabel,
      lastQueriedAt: Date.now(),
      lastQueryError: null,
    };
    if (fid) patch.resultFileId = fid;
    patchModuleHistoryVideoByTaskId("/video", taskId, patch);
  }, [taskId, queryData]);

  useEffect(() => {
    if (!taskId || queryData == null) return;
    const fid = pickVideoFileId(queryData);
    if (!fid) return;
    const archSig = `${taskId}|${fid}`;
    if (lastArchiveAttemptRef.current === archSig) return;
    lastArchiveAttemptRef.current = archSig;
    let cancelled = false;
    void (async () => {
      try {
        const r = await api.videoArchive({ file_id: fid, task_id: taskId });
        if (cancelled) return;
        patchModuleHistoryVideoByTaskId("/video", taskId, {
          localVideoUrl: r.local_url,
          localRelativePath: r.local_relative_path,
          archivedFileId: fid,
          archivedBytes: r.bytes,
          archivedAt: r.saved_at,
        });
        void queryClient.invalidateQueries({ queryKey: ["videoLocalList"] });
      } catch {
        if (!cancelled) lastArchiveAttemptRef.current = null;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [taskId, queryData, queryClient]);

  const handleGenerate = () => {
    const snap = snapshot();
    const err = validateVideoForm(snap);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    videoMutation.mutate(buildVideoGeneratePayload(snap));
  };

  const handleReset = () => {
    setMode("t2v");
    setPrompt("");
    setModel("MiniMax-Hailuo-2.3");
    setDuration(6);
    setResolution("768P");
    setFirstFrameImage("");
    setLastFrameImage("");
    setSubjectRefImages("");
    setTaskId(null);
    setFormError(null);
  };

  const curlExample = useMemo(() => {
    const origin = webOrigin();
    const apiHost = getActiveApiHost();
    const body = JSON.stringify(buildVideoGeneratePayload(snapshot()), null, 2);
    const hostQ = encodeURIComponent(apiHost);
    return `${body}

# 官方（需自行替换 API Key；域名须与顶栏「国内/海外」及任务创建时一致）
curl --request POST \\
  --url '${apiHost}/v1/video_generation' \\
  --header 'Authorization: Bearer YOUR_API_KEY' \\
  --header 'Content-Type: application/json' \\
  --data @video.json

# 本机代理（请求头 X-Minimax-Api-Host 由调试台自动带上，与顶栏一致）
curl --request POST \\
  --url '${origin}/api/video/generate' \\
  --header 'Content-Type: application/json' \\
  --data @video.json

# 查询任务（轮询建议 ≥10s）
curl --request GET \\
  --url '${apiHost}/v1/query/video_generation?task_id=TASK_ID' \\
  --header 'Authorization: Bearer YOUR_API_KEY'

# 下载视频：优先走本机 file-service（携带 minimax_api_host，与顶栏一致；FILE_ID 来自查询结果）
curl -fL -o video.mp4 \\
  '${origin}/api/file-service/content/FILE_ID?minimax_api_host=${hostQ}&filename=task.mp4'`;
  }, [snapshot, sessionTick]);

  const fileId = useMemo(
    () => (queryData ? pickVideoFileId(queryData) : null),
    [queryData]
  );
  const remoteVideoSrc =
    fileId && taskId ? fileServiceContentUrl(fileId, `video-remote-${taskId}.mp4`) : null;
  const statusLabel = readVideoStatus(queryData) || (taskId ? "处理中…" : "—");

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_440px] xl:grid-cols-[minmax(0,1fr)_500px] 2xl:grid-cols-[minmax(0,1fr)_560px]">
        <div className="min-w-0 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight">视频生成</h1>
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
              参考{" "}
              <a
                className="text-[var(--color-accent)] underline-offset-2 hover:underline"
                href="https://platform.minimaxi.com/docs/guides/video-generation"
                target="_blank"
                rel="noreferrer"
              >
                MiniMax 文档 · 视频生成
              </a>
              ：创建任务 → 轮询查询（建议 10s）→ 获取 <code className="rounded bg-[var(--color-panel-2)] px-1">file_id</code>{" "}
              后下载；支持文生 / 图生 / 首尾帧 / 主体参考四种模式。
            </p>
            {!cfg?.api_key_configured && (
              <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
                请先在右上角配置 <strong>API Key</strong>。
              </p>
            )}
          </div>

          <CurlCopyBlock title="请求体与 curl 参考" code={curlExample} />

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium">生成模式</label>
              <div className="grid gap-2 sm:grid-cols-2">
                {MODES.map(({ id, title: mt, desc }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMode(id)}
                    className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                      mode === id
                        ? "border-violet-500/60 bg-violet-500/15 text-violet-100"
                        : "border-[var(--color-border)] bg-[var(--color-panel-2)] text-[var(--color-fg-muted)] hover:border-[var(--color-accent)]"
                    }`}
                  >
                    <div className="font-medium">{mt}</div>
                    <div className="mt-0.5 text-[11px] opacity-90">{desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-sm font-medium">
                <label htmlFor="video-prompt">视频描述</label>
                <span
                  className={
                    prompt.length > VIDEO_PROMPT_MAX ? "text-red-400" : "text-[var(--color-fg-muted)]"
                  }
                >
                  {prompt.length} / {VIDEO_PROMPT_MAX}
                </span>
              </div>
              <textarea
                id="video-prompt"
                ref={promptRef}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value.slice(0, VIDEO_PROMPT_MAX))}
                placeholder="描述镜头、动作、氛围；可在关键处插入运镜标签如 [左移]…"
                rows={5}
                maxLength={VIDEO_PROMPT_MAX}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-violet-500/50"
              />
              <p className="mt-1 text-[11px] text-[var(--color-fg-muted)]">
                部分模型支持在描述中插入 <code className="rounded bg-[var(--color-panel-2)] px-0.5">[运镜]</code> 控制镜头。
              </p>
              <div className="mt-2 flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                {CAMERA_TAGS.map(({ label, tag }) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => insertAtCursor(promptRef.current, tag, setPrompt, prompt)}
                    className="rounded-full border border-[var(--color-border)] bg-[var(--color-panel-2)] px-2 py-0.5 text-[10px] text-[var(--color-fg-muted)] hover:border-violet-500/40"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {mode === "i2v" && (
              <div>
                <label className="mb-1 block text-sm font-medium">首帧图片 URL</label>
                <input
                  value={firstFrameImage}
                  onChange={(e) => setFirstFrameImage(e.target.value)}
                  placeholder="https://... 或本地上传后得到的地址"
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
                />
              </div>
            )}

            {mode === "start_end" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium">首帧图片 URL</label>
                  <input
                    value={firstFrameImage}
                    onChange={(e) => setFirstFrameImage(e.target.value)}
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">尾帧图片 URL</label>
                  <input
                    value={lastFrameImage}
                    onChange={(e) => setLastFrameImage(e.target.value)}
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
                  />
                </div>
                <p className="sm:col-span-2 text-[11px] text-amber-200/80">
                  文档示例推荐使用 <strong>MiniMax-Hailuo-02</strong>；切换本模式时已自动切换模型（可自行改回）。
                </p>
              </div>
            )}

            {mode === "subject" && (
              <div>
                <label className="mb-1 block text-sm font-medium">人物参考图 URL（每行或逗号分隔）</label>
                <textarea
                  value={subjectRefImages}
                  onChange={(e) => setSubjectRefImages(e.target.value)}
                  rows={3}
                  placeholder="https://..."
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
                />
                <p className="mt-1 text-[11px] text-[var(--color-fg-muted)]">
                  将组装为 <code className="rounded bg-[var(--color-panel-2)] px-0.5">subject_reference</code>；模型建议使用{" "}
                  <strong>S2V-01</strong>。
                </p>
              </div>
            )}

            <ModelSelect label="模型" value={model} onChange={setModel} options={VIDEO_MODELS} />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium">时长</label>
                <select
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                >
                  <option value={6}>6 秒</option>
                  <option value={10}>10 秒</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">分辨率</label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                >
                  <option value="512P">512P</option>
                  <option value="768P">768P</option>
                  <option value="1080P">1080P</option>
                </select>
              </div>
            </div>

            {(formError || videoMutation.isError) && (
              <p className="text-sm text-red-400">{formError || (videoMutation.error as Error)?.message}</p>
            )}

            <button
              type="button"
              onClick={handleGenerate}
              disabled={videoMutation.isPending}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {videoMutation.isPending && <Loader2 size={16} className="animate-spin" />}
              <Clapperboard size={18} />
              生成视频
            </button>
          </div>

          {taskId && (
            <div className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium">任务状态</div>
                <button
                  type="button"
                  onClick={() => void refetchVideo()}
                  disabled={isFetching}
                  className="text-xs text-[var(--color-fg-muted)] underline-offset-2 hover:text-violet-300 hover:underline disabled:opacity-50"
                >
                  {isFetching ? "查询中…" : "立即查询"}
                </button>
              </div>
              <p className="text-sm">
                状态: <strong>{statusLabel}</strong>
                {isFetching && <Loader2 className="ml-2 inline size-4 animate-spin opacity-70" />}
              </p>
              <p className="font-mono text-xs text-[var(--color-fg-muted)]">task_id: {taskId}</p>
              {fileId && <p className="font-mono text-xs text-[var(--color-fg-muted)]">file_id: {fileId}</p>}
              <pre className="max-h-48 overflow-auto rounded-md bg-[var(--color-panel-2)] p-3 text-[10px] leading-relaxed">
                {JSON.stringify(queryData ?? {}, null, 2)}
              </pre>
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-4 lg:sticky lg:top-4 lg:self-start">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
            <div className="mb-2 text-sm font-medium text-[var(--color-fg)]">预览</div>
            <div className="flex aspect-video max-h-[min(68vh,30rem)] min-h-[12rem] items-center justify-center rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-panel-2)] text-center text-xs text-[var(--color-fg-muted)]">
              {remoteVideoSrc ? (
                <video
                  key={remoteVideoSrc}
                  controls
                  className="h-full max-h-[min(68vh,30rem)] w-full rounded-lg object-contain"
                  src={remoteVideoSrc}
                />
              ) : (
                <div className="px-4">
                  <VideoIcon className="mx-auto mb-2 size-10 opacity-40" />
                  <p>生成的视频可在左侧任务成功后出现，或通过「任务历史」回溯。</p>
                  <p className="mt-1 text-[10px]">官方说明：生成通常需数分钟；轮询建议 10 秒间隔。</p>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 text-xs text-[var(--color-fg-muted)]">
            <div className="mb-2 font-medium text-[var(--color-fg)]">使用提示</div>
            <ul className="list-inside list-disc space-y-1.5 leading-relaxed">
              <li>文生视频：重点写清镜头、主体动作与光线氛围。</li>
              <li>图生 / 首尾帧：图片需为可访问 URL（可先走「文件管理」上传）。</li>
              <li>主体参考：适合人物一致性要求高的镜头，模型用 S2V-01。</li>
              <li>完成后本机会将视频归档到 <code className="rounded bg-[var(--color-panel-2)] px-0.5">videos</code> 目录。</li>
            </ul>
          </div>

          <PageModuleHistory
            pathname="/video"
            title="任务历史"
            variant="video"
            showClear
            historyListMaxClass="max-h-[min(560px,62vh)]"
          />
        </div>
      </div>
    </div>
  );
}
