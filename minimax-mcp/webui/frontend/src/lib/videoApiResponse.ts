/** 视频生成查询 / 创建响应解析（与官方 query/video_generation 对齐） */

export function pickVideoFileId(data: unknown): string | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const o = data as Record<string, unknown>;
  const direct = o.file_id;
  if (direct != null && direct !== "") return String(direct);
  const nested = o.data;
  if (nested && typeof nested === "object" && nested !== null) {
    const fid = (nested as Record<string, unknown>).file_id;
    if (fid != null && fid !== "") return String(fid);
  }
  return null;
}

export function readVideoStatus(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const o = data as Record<string, unknown>;
  const s =
    o.status ??
    (o.data && typeof o.data === "object" ? (o.data as Record<string, unknown>).status : null);
  if (s == null) return "";
  return String(s);
}

export type VideoProgressKind = "success" | "processing" | "failed" | "unknown";

export function classifyVideoQueryStatus(data: unknown): {
  progress: VideoProgressKind;
  displayLabel: string;
} {
  const raw = readVideoStatus(data);
  const lower = raw.toLowerCase();
  const fid = pickVideoFileId(data);

  if (lower === "fail" || raw === "Fail") {
    return { progress: "failed", displayLabel: raw || "失败" };
  }
  if (lower === "success" || raw === "Success") {
    return { progress: "success", displayLabel: raw || "已完成" };
  }
  if (fid && (lower === "success" || raw === "Success")) {
    return { progress: "success", displayLabel: raw || "已完成" };
  }
  if (fid) {
    return { progress: "success", displayLabel: raw || "已完成" };
  }
  if (!raw) return { progress: "unknown", displayLabel: "未查询" };
  return { progress: "processing", displayLabel: raw || "处理中" };
}

export type VideoHistoryBadgeTone = "success" | "processing" | "failed" | "neutral";

export function videoHistoryBadgeFromPayload(p: Record<string, unknown>): {
  label: string;
  tone: VideoHistoryBadgeTone;
  title?: string;
} {
  if (typeof p.parseError === "string" && p.parseError.trim()) {
    return { label: "提交失败", tone: "failed", title: p.parseError };
  }
  const prog = p.lastQueryProgress;
  if (prog === "success") {
    return {
      label: "已完成",
      tone: "success",
      title: typeof p.lastQueryStatusRaw === "string" ? p.lastQueryStatusRaw : undefined,
    };
  }
  if (prog === "failed") {
    const err = typeof p.lastQueryError === "string" ? p.lastQueryError : "";
    return {
      label: "失败",
      tone: "failed",
      title: err || (typeof p.lastQueryStatusRaw === "string" ? p.lastQueryStatusRaw : undefined),
    };
  }
  if (prog === "processing") {
    return {
      label: "处理中",
      tone: "processing",
      title: typeof p.lastQueryStatusRaw === "string" ? p.lastQueryStatusRaw : undefined,
    };
  }
  if (typeof p.resultFileId === "string" && p.resultFileId) {
    return { label: "已完成", tone: "success", title: "已有 file_id" };
  }
  if (typeof p.taskId === "string" && p.taskId) {
    return { label: "未完成", tone: "neutral", title: "点击「刷新」查询任务（建议间隔 ≥10s）" };
  }
  return { label: "—", tone: "neutral" };
}
