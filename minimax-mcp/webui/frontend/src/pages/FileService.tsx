import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, RefreshCw, Trash2, Download, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { fileServiceContentUrl } from "@/lib/fileServiceUrls";
import { CurlCopyBlock } from "@/components/CurlCopyBlock";
import { addModuleHistory } from "@/lib/moduleHistory";
import { useHistoryRestore } from "@/hooks/useHistoryRestore";

/** 与后端 GET /file-service/list 的 purpose 一致：扫描数据根或 artifacts 子目录 */
type LocalFileTab = "all" | "data_root" | "tts" | "tts_async" | "videos" | "images" | "music" | "uploads";

const TABS: { id: LocalFileTab; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "data_root", label: "Web 历史登记" },
  { id: "tts", label: "TTS 同步" },
  { id: "tts_async", label: "TTS 异步" },
  { id: "videos", label: "视频" },
  { id: "images", label: "图片" },
  { id: "music", label: "音乐" },
  { id: "uploads", label: "上传" },
];

const UPLOAD_TARGETS: { value: string; label: string }[] = [
  { value: "uploads", label: "uploads — 通用上传目录" },
  { value: "tts", label: "tts — 同步语音生成目录" },
  { value: "tts_async", label: "tts_async — 异步语音目录" },
  { value: "videos", label: "videos — 视频生成目录" },
  { value: "images", label: "images — 图片生成目录" },
  { value: "music", label: "music — 音乐生成目录" },
];

const TAB_SET = new Set<string>(TABS.map((t) => t.id));

/** 与后端返回的 purpose 对应；data_root 即数据根下各模块 Web 历史持久化文件 */
const FILE_CATEGORY_LABELS: Record<string, string> = {
  data_root: "Web 历史登记",
  tts: "TTS 同步",
  tts_async: "TTS 异步",
  videos: "视频",
  images: "图片",
  music: "音乐",
  uploads: "上传",
  artifacts: "生成物（其它）",
};

function fileCategoryLabel(purpose: string): string {
  if (!purpose) return "—";
  return FILE_CATEGORY_LABELS[purpose] ?? purpose;
}

function formatBytes(n: number): string {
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

function contentHref(fileId: string | number, filename?: string): string {
  return fileServiceContentUrl(String(fileId), filename);
}

function formatTime(ts: unknown): string {
  const n = typeof ts === "number" ? ts : parseInt(String(ts || 0), 10);
  if (!n) return "—";
  return new Date(n * 1000).toLocaleString("zh-CN");
}

export default function FileService() {
  const qc = useQueryClient();
  const { data: cfg } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });
  const [tab, setTab] = useState<LocalFileTab>("all");
  const [page, setPage] = useState(1);
  const size = 20;
  const [uploadTarget, setUploadTarget] = useState("uploads");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const applyRestore = useCallback((payload: unknown) => {
    if (!payload || typeof payload !== "object") return;
    const p = payload as Record<string, unknown>;
    if (p.kind !== "files") return;
    if (typeof p.tab === "string" && TAB_SET.has(p.tab)) setTab(p.tab as LocalFileTab);
    if (typeof p.page === "number" && p.page >= 1) setPage(p.page);
    if (typeof p.uploadTarget === "string") setUploadTarget(p.uploadTarget);
    else if (typeof p.uploadPurpose === "string" && UPLOAD_TARGETS.some((o) => o.value === p.uploadPurpose))
      setUploadTarget(p.uploadPurpose as string);
  }, []);

  useHistoryRestore("/files", applyRestore);

  const listQuery = useQuery({
    queryKey: ["fileServiceList", page, size, tab, cfg?.web_history_dir],
    queryFn: () => api.fileServiceList({ page, size, purpose: tab }),
  });

  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!uploadFile) throw new Error("请选择文件");
      const fd = new FormData();
      fd.append("file", uploadFile);
      fd.append("purpose", uploadTarget);
      return api.fileServiceUpload(fd);
    },
    onSuccess: () => {
      setUploadFile(null);
      void qc.invalidateQueries({ queryKey: ["fileServiceList"] });
      addModuleHistory("/files", `上传 · ${uploadTarget}`, {
        kind: "files",
        tab,
        page,
        uploadTarget,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (p: { file_id: string; purpose: string }) => api.fileServiceDelete(p),
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ["fileServiceList"] });
      addModuleHistory("/files", `删除 ${vars.file_id}`, {
        kind: "files",
        tab,
        page,
        uploadTarget,
      });
    },
  });

  const files = (listQuery.data?.files as Record<string, unknown>[] | undefined) ?? [];
  const total = listQuery.data?.total;
  const totalNum = typeof total === "number" ? total : total != null ? Number(total) : null;
  const pageItemCount =
    typeof listQuery.data?.page_item_count === "number"
      ? listQuery.data.page_item_count
      : files.length;
  const totalPages =
    typeof listQuery.data?.total_pages === "number"
      ? listQuery.data.total_pages
      : totalNum != null
        ? Math.max(1, Math.ceil(totalNum / size))
        : null;
  const pageBytes =
    typeof listQuery.data?.page_bytes_total === "number"
      ? listQuery.data.page_bytes_total
      : files.reduce((s, r) => s + Number(r.bytes ?? 0), 0);

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const curlList = useMemo(
    () =>
      `curl -sS '${origin}/api/file-service/list?page=${page}&size=${size}&purpose=${encodeURIComponent(tab)}'`,
    [origin, page, size, tab]
  );

  const curlDownload = useMemo(
    () =>
      `curl -fL -o my.bin '${origin}/api/file-service/content/${encodeURIComponent("artifacts/uploads/example.mp3")}?filename=example.mp3'`,
    [origin]
  );

  const curlDelete = useMemo(
    () =>
      `curl -sS -X POST '${origin}/api/file-service/delete' \\
  -H 'Content-Type: application/json' \\
  -d '{"file_id":"artifacts/uploads/your-file.mp3","purpose":""}'`,
    [origin]
  );

  const curlUpload = useMemo(
    () =>
      `curl -sS -X POST '${origin}/api/file-service/upload' \\
  -F 'file=@/path/to/local.bin' \\
  -F 'purpose=uploads'`,
    [origin]
  );

  const handleDelete = (file_id: string, purpose: string) => {
    if (!window.confirm(`确定删除本地文件？\n${file_id}\n（分类：${fileCategoryLabel(purpose)}）`)) return;
    deleteMutation.mutate({ file_id, purpose: purpose || "" });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">文件管理</h1>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          浏览与管理<strong>设置里配置的数据文件夹</strong>（当前进程：
          {cfg?.web_history_dir ? (
            <code className="mx-1 rounded bg-[var(--color-panel-2)] px-1 text-xs">{cfg.web_history_dir}</code>
          ) : (
            <span className="mx-1">加载中…</span>
          )}
          ）下的文件，含<strong> Web 历史登记</strong>（如 <code className="rounded bg-[var(--color-panel-2)] px-1 text-[11px]">web_module_history.json</code>
          ）、各子目录生成物与上传文件。列表与上传均走本机接口，不调用 MiniMax 云端文件 API。
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] pb-3">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setPage(1);
            }}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              tab === id
                ? "bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
                : "text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] hover:text-[var(--color-fg)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
        <div className="min-w-[200px] flex-1">
          <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">上传到子目录</label>
          <select
            value={uploadTarget}
            onChange={(e) => setUploadTarget(e.target.value)}
            className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
          >
            {UPLOAD_TARGETS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">选择文件</label>
          <input
            type="file"
            onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
            className="block text-sm"
          />
        </div>
        <button
          type="button"
          disabled={uploadMutation.isPending || !uploadFile}
          onClick={() => uploadMutation.mutate()}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          {uploadMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          上传文件
        </button>
        <button
          type="button"
          onClick={async () => {
            await listQuery.refetch();
            addModuleHistory("/files", `刷新列表 · ${tab} · p${page}`, {
              kind: "files",
              tab,
              page,
              uploadTarget,
            });
          }}
          disabled={listQuery.isFetching}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] px-4 py-2 text-sm hover:border-[var(--color-accent)] disabled:opacity-50"
        >
          <RefreshCw size={16} className={listQuery.isFetching ? "animate-spin" : ""} />
          刷新
        </button>
      </div>
      {uploadMutation.error && (
        <p className="text-sm text-red-400">{(uploadMutation.error as Error).message}</p>
      )}
      {uploadMutation.isSuccess && (
        <p className="text-sm text-emerald-400/90">上传成功，已刷新列表。</p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="总文件数" value={totalNum != null ? String(totalNum) : "—"} />
        <StatCard label="当前页数量" value={String(pageItemCount)} />
        <StatCard label="总页数" value={totalPages != null ? String(totalPages) : "—"} />
        <StatCard label="当前页大小" value={formatBytes(pageBytes)} />
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)]">
        {listQuery.error && (
          <div className="border-b border-[var(--color-border)] p-4 text-sm text-red-400">
            {(listQuery.error as Error).message}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-[var(--color-border)] bg-[var(--color-panel-2)] text-xs text-[var(--color-fg-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">文件名</th>
                <th className="px-4 py-3 font-medium">相对路径</th>
                <th className="px-4 py-3 font-medium">分类</th>
                <th className="px-4 py-3 font-medium">大小</th>
                <th className="px-4 py-3 font-medium">修改时间</th>
                <th className="px-4 py-3 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {listQuery.isFetching && files.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-fg-muted)]">
                    <Loader2 className="mx-auto mb-2 animate-spin" size={24} />
                    加载中…
                  </td>
                </tr>
              ) : files.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-fg-muted)]">
                    暂无文件
                  </td>
                </tr>
              ) : (
                files.map((row, idx) => {
                  const fid = row.file_id;
                  const rel = String(fid ?? "");
                  const fn = String(row.filename ?? "");
                  const pur = String(row.purpose ?? "");
                  return (
                    <tr
                      key={`${rel}-${idx}`}
                      className="border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-panel-2)]/60"
                    >
                      <td className="max-w-[160px] truncate px-4 py-3 font-mono text-xs">{fn || "—"}</td>
                      <td className="max-w-[220px] truncate px-4 py-3 font-mono text-xs" title={rel}>
                        {rel || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs">{fileCategoryLabel(pur)}</td>
                      <td className="px-4 py-3 text-xs">{formatBytes(Number(row.bytes ?? 0))}</td>
                      <td className="px-4 py-3 text-xs text-[var(--color-fg-muted)]">
                        {formatTime(row.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={contentHref(rel, fn)}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2 py-1 text-xs hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
                            download={fn || undefined}
                          >
                            <Download size={12} />
                            下载
                          </a>
                          <button
                            type="button"
                            disabled={deleteMutation.isPending}
                            onClick={() => {
                              if (!rel) return;
                              handleDelete(rel, pur);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-red-500/30 px-2 py-1 text-xs text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                          >
                            <Trash2 size={12} />
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {(files.length > 0 || page > 1) &&
          (totalPages == null ? true : totalPages > 1) && (
            <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] px-4 py-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-md border border-[var(--color-border)] px-3 py-1 text-xs disabled:opacity-40"
              >
                上一页
              </button>
              <span className="text-xs text-[var(--color-fg-muted)]">
                {totalPages != null ? `${page} / ${totalPages}` : `第 ${page} 页`}
              </span>
              <button
                type="button"
                disabled={totalPages != null ? page >= totalPages : files.length < size}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-md border border-[var(--color-border)] px-3 py-1 text-xs disabled:opacity-40"
              >
                下一页
              </button>
            </div>
          )}
      </div>

      {deleteMutation.error && (
        <p className="text-sm text-red-400">{(deleteMutation.error as Error).message}</p>
      )}

      <div className="space-y-4">
        <h2 className="text-lg font-semibold">本机 API 参考</h2>
        <p className="text-sm text-[var(--color-fg-muted)]">
          下列请求发往当前 Web 控制台（同源）。列表参数{" "}
          <code className="rounded bg-[var(--color-panel-2)] px-1">purpose</code> 取值：{" "}
          <code className="rounded bg-[var(--color-panel-2)] px-1">all</code>、
          <code className="rounded bg-[var(--color-panel-2)] px-1">data_root</code>
          （仅数据根下一层文件，即 Web 模块历史登记等）、
          <code className="rounded bg-[var(--color-panel-2)] px-1">tts</code>、
          <code className="rounded bg-[var(--color-panel-2)] px-1">tts_async</code>、
          <code className="rounded bg-[var(--color-panel-2)] px-1">videos</code>、
          <code className="rounded bg-[var(--color-panel-2)] px-1">images</code>、
          <code className="rounded bg-[var(--color-panel-2)] px-1">music</code>、
          <code className="rounded bg-[var(--color-panel-2)] px-1">uploads</code>
          。下载路径中 <code className="rounded bg-[var(--color-panel-2)] px-1">file_id</code>{" "}
          为相对数据根的 POSIX 路径（需 URL 编码）。
        </p>
        <CurlCopyBlock title="列出文件" code={curlList} />
        <CurlCopyBlock title="本机文件下载" code={curlDownload} />
        <CurlCopyBlock title="上传文件" code={curlUpload} />
        <CurlCopyBlock title="删除文件" code={curlDelete} />
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] px-4 py-3">
      <div className="text-2xl font-semibold tabular-nums text-[var(--color-fg)]">{value}</div>
      <div className="mt-1 text-xs text-[var(--color-fg-muted)]">{label}</div>
    </div>
  );
}
