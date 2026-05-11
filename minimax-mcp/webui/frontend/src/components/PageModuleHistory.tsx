import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { History, Trash2, Undo2, RefreshCw, Download, Loader2, HardDrive } from "lucide-react";
import {
  formatHistoryTime,
  getModuleHistory,
  removeModuleHistory,
  clearModuleHistory,
  patchModuleHistoryItemById,
  subscribeModuleHistory,
  type ModuleHistoryItem,
} from "@/lib/moduleHistory";
import {
  previewTextFromTtsAsyncHistoryPayload,
  voiceModelFromTtsAsyncHistoryPayload,
} from "@/lib/ttsAsyncFormHydrate";
import {
  classifyTtsAsyncQueryStatus,
  pickFileId,
  ttsAsyncHistoryBadgeFromPayload,
  type TtsAsyncHistoryBadgeTone,
} from "@/lib/ttsAsyncApiResponse";
import {
  classifyVideoQueryStatus,
  pickVideoFileId,
  videoHistoryBadgeFromPayload,
  type VideoHistoryBadgeTone,
} from "@/lib/videoApiResponse";
import { fileServiceContentUrl } from "@/lib/fileServiceUrls";
import { api } from "@/lib/api";

type Props = {
  pathname: string;
  title?: string;
  /** 仅展示含音频路径的成功记录（同步语音页用） */
  successAudioOnly?: boolean;
  /** 异步语音 / 视频生成：富卡片与本地归档 */
  variant?: "default" | "tts-async" | "video";
  showClear?: boolean;
  /** 覆盖任务历史列表容器的 max-height（Tailwind 类），视频页可加大 */
  historyListMaxClass?: string;
};

export default function PageModuleHistory({
  pathname,
  title = "历史记录",
  successAudioOnly = false,
  variant = "default",
  showClear = false,
  historyListMaxClass = "max-h-[min(420px,50vh)]",
}: Props) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tick, setTick] = useState(0);

  useEffect(() => subscribeModuleHistory(() => setTick((t) => t + 1)), []);

  const items = useMemo(() => {
    let list = getModuleHistory(pathname);
    if (successAudioOnly) {
      list = list.filter((it) => {
        const p = it.payload as Record<string, unknown> | null;
        return !!(p && typeof p === "object" && p.kind === "tts" && p.audioPath);
      });
    }
    return list.slice(0, 30);
  }, [pathname, tick, successAudioOnly]);

  const count = items.length;

  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-fg)]">
          <History size={16} className="text-[var(--color-accent)]" />
          {title}
          <span className="rounded-full bg-[var(--color-panel-2)] px-2 py-0.5 text-xs font-normal text-[var(--color-fg-muted)]">
            {count}
          </span>
        </div>
        {showClear && count > 0 && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm("确定清空本页全部历史？")) clearModuleHistory(pathname);
            }}
            className="text-[10px] text-[var(--color-fg-muted)] underline-offset-2 hover:text-amber-300 hover:underline"
          >
            清空
          </button>
        )}
      </div>
      {count === 0 ? (
        <p className="text-xs leading-relaxed text-[var(--color-fg-muted)]">
          暂无历史记录。生成成功后会自动保存到此处与左侧栏，可点击回溯恢复表单与试听。
        </p>
      ) : (
        <ul className={`${historyListMaxClass} space-y-2 overflow-y-auto pr-1 scrollbar-thin`}>
          {items.map((it) => (
            <HistoryRow
              key={it.id}
              item={it}
              pathname={pathname}
              navigate={navigate}
              variant={variant}
              queryClient={queryClient}
            />
          ))}
        </ul>
      )}
      {variant === "tts-async" && (
        <div className="mt-4 border-t border-[var(--color-border)] pt-3">
          <TtsAsyncLocalStoragePanel />
        </div>
      )}
      {variant === "video" && (
        <div className="mt-4 border-t border-[var(--color-border)] pt-3">
          <VideoLocalStoragePanel />
        </div>
      )}
    </div>
  );
}

function formatBytesShort(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0 B";
  const u = ["B", "KB", "MB", "GB"];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v < 10 && i > 0 ? v.toFixed(1) : Math.round(v)} ${u[i]}`;
}

function TtsAsyncLocalStoragePanel() {
  const qc = useQueryClient();
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["ttsAsyncLocalList"],
    queryFn: api.ttsAsyncLocalList,
  });

  const delMut = useMutation({
    mutationFn: (name: string) => api.ttsAsyncLocalDelete(name),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ttsAsyncLocalList"] });
    },
  });

  const files = data?.files ?? [];
  const dir = data?.directory ?? "";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-fg)]">
          <HardDrive size={14} className="text-[var(--color-accent)]" />
          本地归档
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="text-[10px] text-[var(--color-fg-muted)] underline-offset-2 hover:text-[var(--color-accent)] hover:underline disabled:opacity-50"
        >
          {isFetching ? "刷新中…" : "刷新列表"}
        </button>
      </div>
      <p className="text-[10px] leading-relaxed text-[var(--color-fg-muted)]">
        任务完成并拿到 <code className="rounded bg-[var(--color-panel-2)] px-0.5">file_id</code> 后，会自动下载到{" "}
        <code className="break-all rounded bg-[var(--color-panel-2)] px-0.5">tts_async</code>{" "}
        目录（与 MCP 的 <code className="rounded bg-[var(--color-panel-2)] px-0.5">output_dir</code> 一致），经{" "}
        <code className="rounded bg-[var(--color-panel-2)] px-0.5">/api/files/…</code> 访问。
      </p>
      {dir && (
        <p className="break-all font-mono text-[9px] text-[var(--color-fg-muted)] opacity-80" title={dir}>
          {dir}
        </p>
      )}
      {files.length === 0 ? (
        <p className="text-[10px] text-[var(--color-fg-muted)]">暂无本地文件。</p>
      ) : (
        <ul className="max-h-40 space-y-1 overflow-y-auto pr-1 scrollbar-thin text-[10px]">
          {files.map((f) => (
            <li
              key={f.name}
              className="flex flex-wrap items-center justify-between gap-1 rounded border border-[var(--color-border)] bg-[var(--color-panel-2)]/40 px-2 py-1"
            >
              <span className="min-w-0 flex-1 truncate font-mono text-[var(--color-fg)]" title={f.name}>
                {f.name}
              </span>
              <span className="shrink-0 text-[var(--color-fg-muted)]">{formatBytesShort(f.bytes)}</span>
              <span className="w-full sm:w-auto sm:pl-1">
                <a
                  href={f.url}
                  download
                  className="mr-1 text-emerald-400 underline-offset-2 hover:underline"
                >
                  下载
                </a>
                <button
                  type="button"
                  disabled={delMut.isPending}
                  onClick={() => {
                    if (!window.confirm(`删除本地文件？\n${f.name}`)) return;
                    delMut.mutate(f.name);
                  }}
                  className="text-red-400/90 underline-offset-2 hover:underline disabled:opacity-50"
                >
                  删除
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function VideoLocalStoragePanel() {
  const qc = useQueryClient();
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["videoLocalList"],
    queryFn: api.videoLocalList,
  });

  const delMut = useMutation({
    mutationFn: (name: string) => api.videoLocalDelete(name),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["videoLocalList"] });
    },
  });

  const files = data?.files ?? [];
  const dir = data?.directory ?? "";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-fg)]">
          <HardDrive size={14} className="text-violet-400" />
          视频本地库
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="text-[10px] text-[var(--color-fg-muted)] underline-offset-2 hover:text-violet-300 hover:underline disabled:opacity-50"
        >
          {isFetching ? "刷新中…" : "刷新列表"}
        </button>
      </div>
      <p className="text-[10px] leading-relaxed text-[var(--color-fg-muted)]">
        任务成功后自动写入 <code className="rounded bg-[var(--color-panel-2)] px-0.5">videos</code> 目录。
      </p>
      {dir && (
        <p className="break-all font-mono text-[9px] text-[var(--color-fg-muted)] opacity-80" title={dir}>
          {dir}
        </p>
      )}
      {files.length === 0 ? (
        <p className="text-[10px] text-[var(--color-fg-muted)]">暂无本地视频文件。</p>
      ) : (
        <ul className="max-h-52 space-y-1 overflow-y-auto pr-1 scrollbar-thin text-[10px]">
          {files.map((f) => (
            <li
              key={f.name}
              className="flex flex-wrap items-center justify-between gap-1 rounded border border-[var(--color-border)] bg-[var(--color-panel-2)]/40 px-2 py-1"
            >
              <span className="min-w-0 flex-1 truncate font-mono text-[var(--color-fg)]" title={f.name}>
                {f.name}
              </span>
              <span className="shrink-0 text-[var(--color-fg-muted)]">{formatBytesShort(f.bytes)}</span>
              <span className="w-full sm:w-auto sm:pl-1">
                <a
                  href={f.url}
                  download
                  className="mr-1 text-violet-300 underline-offset-2 hover:underline"
                >
                  下载
                </a>
                <button
                  type="button"
                  disabled={delMut.isPending}
                  onClick={() => {
                    if (!window.confirm(`删除本地视频？\n${f.name}`)) return;
                    delMut.mutate(f.name);
                  }}
                  className="text-red-400/90 underline-offset-2 hover:underline disabled:opacity-50"
                >
                  删除
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const VIDEO_BADGE_TONE: Record<VideoHistoryBadgeTone, string> = {
  success: "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/35",
  processing: "bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/30",
  failed: "bg-red-500/15 text-red-200 ring-1 ring-red-500/30",
  neutral: "bg-[var(--color-panel)] text-[var(--color-fg-muted)] ring-1 ring-[var(--color-border)]",
};

function VideoHistoryRowContent({
  item,
  pathname,
  navigate,
  queryClient,
  payload: p,
}: {
  item: ModuleHistoryItem;
  pathname: string;
  navigate: ReturnType<typeof useNavigate>;
  queryClient: ReturnType<typeof useQueryClient>;
  payload: Record<string, unknown>;
}) {
  const [rowQueryBusy, setRowQueryBusy] = useState(false);
  const [saveLocalBusy, setSaveLocalBusy] = useState(false);
  const [removeLocalBusy, setRemoveLocalBusy] = useState(false);

  const badge = videoHistoryBadgeFromPayload(p);
  const taskId = typeof p.taskId === "string" && p.taskId ? p.taskId : null;
  const resultFileId = typeof p.resultFileId === "string" && p.resultFileId ? p.resultFileId : null;
  const localVideoUrl = typeof p.localVideoUrl === "string" && p.localVideoUrl ? p.localVideoUrl : null;
  const preview = typeof p.prompt === "string" ? p.prompt.slice(0, 120) : "";
  const modeLabel = typeof p.mode === "string" ? p.mode : "";

  const remoteVideoHref =
    resultFileId && taskId
      ? fileServiceContentUrl(resultFileId, `video-${taskId}.mp4`)
      : null;

  const persistVideoToLocal = async (fileId: string, tid: string) => {
    const r = await api.videoArchive({ file_id: fileId, task_id: tid });
    patchModuleHistoryItemById(pathname, item.id, {
      localVideoUrl: r.local_url,
      localRelativePath: r.local_relative_path,
      archivedFileId: fileId,
      archivedBytes: r.bytes,
      archivedAt: r.saved_at,
    });
    void queryClient.invalidateQueries({ queryKey: ["videoLocalList"] });
  };

  const runVideoQuery = async () => {
    if (!taskId) return;
    setRowQueryBusy(true);
    try {
      const data = await api.videoQuery(taskId);
      const cls = classifyVideoQueryStatus(data);
      const fid = pickVideoFileId(data);
      const patch: Record<string, unknown> = {
        lastQueryProgress: cls.progress,
        lastQueryStatusRaw: cls.displayLabel,
        lastQueriedAt: Date.now(),
        lastQueryError: null,
      };
      if (fid) patch.resultFileId = fid;
      patchModuleHistoryItemById(pathname, item.id, patch);
      void queryClient.invalidateQueries({ queryKey: ["videoQuery", taskId] });
      if (fid) {
        try {
          await persistVideoToLocal(fid, taskId);
        } catch {
          /* 忽略归档失败 */
        }
      }
    } catch (e) {
      patchModuleHistoryItemById(pathname, item.id, {
        lastQueryProgress: "failed",
        lastQueryStatusRaw: "查询失败",
        lastQueryError: e instanceof Error ? e.message : String(e),
        lastQueriedAt: Date.now(),
      });
    } finally {
      setRowQueryBusy(false);
    }
  };

  const saveRemoteOnly = async () => {
    if (!resultFileId || !taskId) return;
    setSaveLocalBusy(true);
    try {
      await persistVideoToLocal(resultFileId, taskId);
    } finally {
      setSaveLocalBusy(false);
    }
  };

  const removeLocalVideo = async () => {
    if (!localVideoUrl) return;
    const seg = localVideoUrl.split("/").filter(Boolean).pop();
    if (!seg) return;
    const name = decodeURIComponent(seg);
    if (!window.confirm(`删除本地视频文件？\n${name}`)) return;
    setRemoveLocalBusy(true);
    try {
      await api.videoLocalDelete(name);
      patchModuleHistoryItemById(pathname, item.id, {
        localVideoUrl: null,
        localRelativePath: null,
        archivedFileId: null,
        archivedBytes: null,
        archivedAt: null,
      });
      void queryClient.invalidateQueries({ queryKey: ["videoLocalList"] });
    } finally {
      setRemoveLocalBusy(false);
    }
  };

  return (
    <li className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)]/50 p-2 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-1.5">
        <div className="min-w-0 flex-1 line-clamp-2 font-medium text-[var(--color-fg)]">{item.title}</div>
        <span
          title={badge.title}
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${VIDEO_BADGE_TONE[badge.tone]}`}
        >
          {badge.label}
        </span>
      </div>
      <div className="mt-0.5 text-[10px] text-[var(--color-fg-muted)]">{formatHistoryTime(item.at)}</div>
      {preview && (
        <p className="mt-1.5 line-clamp-2 text-[10px] leading-snug text-[var(--color-fg-muted)]">{preview}</p>
      )}
      {modeLabel && (
        <div className="mt-1 text-[10px] text-[var(--color-fg-muted)]">
          模式 <code className="rounded bg-[var(--color-panel)] px-0.5">{modeLabel}</code>
          {typeof p.model === "string" && (
            <>
              {" "}
              · 模型 <code className="rounded bg-[var(--color-panel)] px-0.5">{p.model}</code>
            </>
          )}
        </div>
      )}
      {taskId && (
        <div className="mt-1 font-mono text-[10px] text-[var(--color-fg-muted)]">task: {taskId}</div>
      )}
      {localVideoUrl && (
        <div className="mt-2 space-y-1 rounded-md border border-violet-500/25 bg-violet-500/5 p-2">
          <div className="text-[10px] font-medium text-violet-200/90">本地视频</div>
          <video
            controls
            src={localVideoUrl}
            className="aspect-video max-h-40 min-h-[5.5rem] w-full max-w-full rounded object-contain sm:max-h-44"
            preload="metadata"
          />
          <div className="flex flex-wrap gap-1">
            <a
              href={localVideoUrl}
              download
              className="text-[10px] text-violet-300 underline-offset-2 hover:underline"
            >
              下载
            </a>
            <button
              type="button"
              disabled={removeLocalBusy}
              onClick={() => void removeLocalVideo()}
              className="text-[10px] text-red-300 hover:underline disabled:opacity-50"
            >
              删本地
            </button>
          </div>
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() =>
            navigate({ pathname, search: `?rh=${encodeURIComponent(item.id)}` }, { replace: false })
          }
          className="inline-flex items-center gap-1 rounded-md bg-violet-600/90 px-2 py-1 text-[10px] font-medium text-white hover:bg-violet-500"
        >
          <Undo2 size={10} />
          回溯
        </button>
        {taskId && (
          <button
            type="button"
            disabled={rowQueryBusy}
            onClick={() => void runVideoQuery()}
            title="GET /api/video/query/:task_id，成功后尝试本地归档"
            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2 py-1 text-[10px] text-[var(--color-fg-muted)] hover:border-violet-500/40 disabled:opacity-50"
          >
            {rowQueryBusy ? <Loader2 size={10} className="animate-spin" /> : <RefreshCw size={10} />}
            刷新
          </button>
        )}
        {resultFileId && taskId && !localVideoUrl && (
          <button
            type="button"
            disabled={saveLocalBusy}
            onClick={() => void saveRemoteOnly()}
            className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[10px] text-sky-200 disabled:opacity-50"
          >
            {saveLocalBusy ? <Loader2 size={10} className="animate-spin" /> : <HardDrive size={10} />}
            保存本地
          </button>
        )}
        {remoteVideoHref && (
          <a
            href={remoteVideoHref}
            download
            className="inline-flex items-center gap-1 rounded-md border border-emerald-500/50 px-2 py-1 text-[10px] text-emerald-200"
          >
            <Download size={10} />
            远程
          </a>
        )}
        <button
          type="button"
          onClick={() => removeModuleHistory(pathname, item.id)}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2 py-1 text-[10px] text-[var(--color-fg-muted)] hover:border-red-500/40 hover:text-red-400"
        >
          <Trash2 size={10} />
          删除
        </button>
      </div>
    </li>
  );
}

const ASYNC_BADGE_TONE: Record<TtsAsyncHistoryBadgeTone, string> = {
  success: "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/35",
  processing: "bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/30",
  failed: "bg-red-500/15 text-red-200 ring-1 ring-red-500/30",
  neutral: "bg-[var(--color-panel)] text-[var(--color-fg-muted)] ring-1 ring-[var(--color-border)]",
};

function HistoryRow({
  item,
  pathname,
  navigate,
  variant,
  queryClient,
}: {
  item: ModuleHistoryItem;
  pathname: string;
  navigate: ReturnType<typeof useNavigate>;
  variant: "default" | "tts-async" | "video";
  queryClient: ReturnType<typeof useQueryClient>;
}) {
  const [rowQueryBusy, setRowQueryBusy] = useState(false);
  const [saveLocalBusy, setSaveLocalBusy] = useState(false);
  const [removeLocalBusy, setRemoveLocalBusy] = useState(false);
  const p = item.payload as Record<string, unknown> | null;
  if (variant === "video" && p && typeof p === "object" && p.kind === "video") {
    return (
      <VideoHistoryRowContent
        item={item}
        pathname={pathname}
        navigate={navigate}
        queryClient={queryClient}
        payload={p}
      />
    );
  }
  const isAsync = variant === "tts-async" && p && typeof p === "object" && p.kind === "tts-async";
  const pRec = isAsync && p ? p : null;
  const badge = pRec ? ttsAsyncHistoryBadgeFromPayload(pRec) : null;
  const preview = isAsync ? previewTextFromTtsAsyncHistoryPayload(p) : "";
  const vm = isAsync ? voiceModelFromTtsAsyncHistoryPayload(p) : {};
  const asyncTaskId = isAsync && typeof p.taskId === "string" && p.taskId ? p.taskId : null;
  const resultFileId = isAsync && typeof p.resultFileId === "string" && p.resultFileId ? p.resultFileId : null;
  const resultFmt =
    isAsync && typeof p.resultAudioFormat === "string" && p.resultAudioFormat
      ? String(p.resultAudioFormat).replace(/^\./, "")
      : "mp3";
  const localAudioUrl =
    isAsync && typeof p?.localAudioUrl === "string" && p.localAudioUrl ? p.localAudioUrl : null;
  const asyncDownloadHref =
    resultFileId && asyncTaskId
      ? fileServiceContentUrl(
          resultFileId,
          `minimax-async-tts-${asyncTaskId}.${resultFmt}`
        )
      : null;

  const persistRemoteToLocal = async (fileId: string, taskId: string, fmt: string) => {
    const r = await api.ttsAsyncArchive({ file_id: fileId, task_id: taskId, format: fmt });
    patchModuleHistoryItemById(pathname, item.id, {
      localAudioUrl: r.local_url,
      localRelativePath: r.local_relative_path,
      archivedFileId: fileId,
      archivedBytes: r.bytes,
      archivedAt: r.saved_at,
    });
    void queryClient.invalidateQueries({ queryKey: ["ttsAsyncLocalList"] });
  };

  const runSidebarQuery = async () => {
    if (!asyncTaskId || !pRec) return;
    setRowQueryBusy(true);
    try {
      const data = await api.ttsAsyncQuery(asyncTaskId);
      const cls = classifyTtsAsyncQueryStatus(data);
      const fid = pickFileId(data as Record<string, unknown>);
      const fmtRaw = typeof pRec.resultAudioFormat === "string" ? pRec.resultAudioFormat : "mp3";
      const fmt = fmtRaw.replace(/^\./, "").toLowerCase() || "mp3";
      const patch: Record<string, unknown> = {
        lastQueryProgress: cls.progress,
        lastQueryStatusRaw: cls.displayLabel,
        lastQueriedAt: Date.now(),
        lastQueryError: null,
      };
      if (fid) {
        patch.resultFileId = fid;
        patch.resultAudioFormat = fmt;
      }
      patchModuleHistoryItemById(pathname, item.id, patch);
      void queryClient.invalidateQueries({ queryKey: ["ttsAsyncQuery", asyncTaskId] });
      if (fid) {
        try {
          await persistRemoteToLocal(fid, asyncTaskId, fmt);
        } catch {
          /* 归档失败不影响查询结果 */
        }
      }
    } catch (e) {
      patchModuleHistoryItemById(pathname, item.id, {
        lastQueryProgress: "failed",
        lastQueryStatusRaw: "查询失败",
        lastQueryError: e instanceof Error ? e.message : String(e),
        lastQueriedAt: Date.now(),
      });
    } finally {
      setRowQueryBusy(false);
    }
  };

  const saveRemoteToLocalOnly = async () => {
    if (!resultFileId || !asyncTaskId || !pRec) return;
    setSaveLocalBusy(true);
    try {
      await persistRemoteToLocal(resultFileId, asyncTaskId, resultFmt);
    } finally {
      setSaveLocalBusy(false);
    }
  };

  const removeLocalFile = async () => {
    if (!localAudioUrl) return;
    const seg = localAudioUrl.split("/").filter(Boolean).pop();
    if (!seg) return;
    const name = decodeURIComponent(seg);
    if (!window.confirm(`删除本地归档文件？\n${name}`)) return;
    setRemoveLocalBusy(true);
    try {
      await api.ttsAsyncLocalDelete(name);
      patchModuleHistoryItemById(pathname, item.id, {
        localAudioUrl: null,
        localRelativePath: null,
        archivedFileId: null,
        archivedBytes: null,
        archivedAt: null,
      });
      void queryClient.invalidateQueries({ queryKey: ["ttsAsyncLocalList"] });
    } finally {
      setRemoveLocalBusy(false);
    }
  };

  return (
    <li className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)]/50 p-2 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-1.5">
        <div className="min-w-0 flex-1 line-clamp-2 font-medium text-[var(--color-fg)]">{item.title}</div>
        {badge && (
          <span
            title={badge.title}
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${ASYNC_BADGE_TONE[badge.tone]}`}
          >
            {badge.label}
          </span>
        )}
      </div>
      <div className="mt-0.5 text-[10px] text-[var(--color-fg-muted)]">{formatHistoryTime(item.at)}</div>
      {isAsync && preview && (
        <p className="mt-1.5 line-clamp-2 text-[10px] leading-snug text-[var(--color-fg-muted)]">{preview}</p>
      )}
      {isAsync && (vm.voiceId || vm.model) && (
        <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-[var(--color-fg-muted)]">
          {vm.voiceId && (
            <span>
              音色 <code className="rounded bg-[var(--color-panel)] px-0.5">{vm.voiceId}</code>
            </span>
          )}
          {vm.model && (
            <span>
              模型 <code className="rounded bg-[var(--color-panel)] px-0.5">{vm.model}</code>
            </span>
          )}
        </div>
      )}
      {isAsync && asyncTaskId && (
        <div className="mt-1 font-mono text-[10px] text-[var(--color-fg-muted)]">ID: {asyncTaskId}</div>
      )}
      {isAsync && localAudioUrl && (
        <div className="mt-2 space-y-1.5 rounded-md border border-emerald-500/25 bg-emerald-500/5 p-2">
          <div className="text-[10px] font-medium text-emerald-200/90">本地归档（持久化）</div>
          <audio controls src={localAudioUrl} className="h-8 w-full max-w-full" preload="metadata" />
          <div className="flex flex-wrap gap-1.5">
            <a
              href={localAudioUrl}
              download
              className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 px-2 py-0.5 text-[10px] text-emerald-200 hover:bg-emerald-500/10"
            >
              <Download size={10} />
              本地下载
            </a>
            <button
              type="button"
              disabled={removeLocalBusy}
              onClick={() => void removeLocalFile()}
              className="rounded-md border border-red-500/35 px-2 py-0.5 text-[10px] text-red-300 hover:bg-red-500/10 disabled:opacity-50"
            >
              {removeLocalBusy ? "…" : "删本地文件"}
            </button>
          </div>
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() =>
            navigate({ pathname, search: `?rh=${encodeURIComponent(item.id)}` }, { replace: false })
          }
          className="inline-flex items-center gap-1 rounded-md bg-emerald-600/90 px-2 py-1 text-[10px] font-medium text-white hover:bg-emerald-500"
        >
          <Undo2 size={10} />
          回溯
        </button>
        {isAsync && asyncTaskId && (
          <button
            type="button"
            disabled={rowQueryBusy}
            onClick={() => void runSidebarQuery()}
            title="请求本机 /api/tts-async/query 并更新状态与下载信息"
            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2 py-1 text-[10px] text-[var(--color-fg-muted)] hover:border-[var(--color-accent)] disabled:opacity-50"
          >
            {rowQueryBusy ? <Loader2 size={10} className="animate-spin" /> : <RefreshCw size={10} />}
            刷新
          </button>
        )}
        {isAsync && resultFileId && asyncTaskId && !localAudioUrl && (
          <button
            type="button"
            disabled={saveLocalBusy}
            onClick={() => void saveRemoteToLocalOnly()}
            title="写入本机 output_dir/tts_async，便于离线管理与试听"
            className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[10px] font-medium text-sky-200 hover:bg-sky-500/20 disabled:opacity-50"
          >
            {saveLocalBusy ? <Loader2 size={10} className="animate-spin" /> : <HardDrive size={10} />}
            保存到本地
          </button>
        )}
        {isAsync && asyncDownloadHref && (
          <a
            href={asyncDownloadHref}
            download
            className="inline-flex items-center gap-1 rounded-md bg-emerald-600/90 px-2 py-1 text-[10px] font-medium text-white hover:bg-emerald-500"
          >
            <Download size={10} />
            远程下载
          </a>
        )}
        <button
          type="button"
          onClick={() => removeModuleHistory(pathname, item.id)}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2 py-1 text-[10px] text-[var(--color-fg-muted)] hover:border-red-500/40 hover:text-red-400"
        >
          <Trash2 size={10} />
          删除
        </button>
      </div>
    </li>
  );
}
