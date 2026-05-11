/**
 * 异步 T2A 创建/查询 API 响应的通用解析（前端与历史侧栏共用）。
 */

export function pickTaskId(data: Record<string, unknown>): string | null {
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

export function pickFileId(data: Record<string, unknown>): string | null {
  const direct = data.file_id;
  if (direct != null && direct !== "") return String(direct);
  const nested = data.data;
  if (nested && typeof nested === "object" && nested !== null) {
    const fid = (nested as Record<string, unknown>).file_id;
    if (fid != null && fid !== "") return String(fid);
  }
  return null;
}

export function pickTraceId(data: Record<string, unknown>): string | null {
  const br = data.base_resp;
  if (br && typeof br === "object" && br !== null) {
    const tr = (br as Record<string, unknown>).trace_id;
    if (tr != null && tr !== "") return String(tr);
  }
  const nested = data.data;
  if (nested && typeof nested === "object" && nested !== null) {
    const tr = (nested as Record<string, unknown>).trace_id;
    if (tr != null && tr !== "") return String(tr);
  }
  return null;
}

export function readStatusLabel(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const o = data as Record<string, unknown>;
  const s =
    o.status ??
    (o.data && typeof o.data === "object" ? (o.data as Record<string, unknown>).status : null);
  if (s == null) return "";
  return String(s);
}

/** 用于 UI 与历史卡片展示 */
export type TtsAsyncProgressKind = "success" | "processing" | "failed" | "unknown";

/**
 * 根据查询响应判断任务进度（兼容常见英文/中文状态与 file_id 兜底）。
 */
export function classifyTtsAsyncQueryStatus(data: unknown): {
  progress: TtsAsyncProgressKind;
  /** 用于展示的简短文案（优先原始 status） */
  displayLabel: string;
} {
  const raw = readStatusLabel(data);
  const s = raw.toLowerCase();
  const rec = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  const fid = rec ? pickFileId(rec) : null;

  if (
    s.includes("fail") ||
    s.includes("error") ||
    s.includes("失败") ||
    s.includes("invalid") ||
    s.includes("cancel")
  ) {
    return { progress: "failed", displayLabel: raw || "失败" };
  }

  if (
    s.includes("success") ||
    s.includes("complete") ||
    s.includes("成功") ||
    s.includes("finished") ||
    s.includes("done")
  ) {
    return { progress: "success", displayLabel: raw || "已完成" };
  }

  if (fid) {
    return { progress: "success", displayLabel: raw || "已完成" };
  }

  if (
    s.includes("process") ||
    s.includes("pend") ||
    s.includes("ing") ||
    s.includes("处理") ||
    s.includes("进行") ||
    s.includes("wait") ||
    s.includes("队列")
  ) {
    return { progress: "processing", displayLabel: raw || "处理中" };
  }

  if (!raw && !fid) {
    return { progress: "unknown", displayLabel: "未查询" };
  }

  return { progress: "processing", displayLabel: raw || "处理中" };
}

export type TtsAsyncHistoryBadgeTone = "success" | "processing" | "failed" | "neutral";

/** 任务历史卡片上的状态文案（与 lastQueryProgress / 查询结果一致） */
export function ttsAsyncHistoryBadgeFromPayload(p: Record<string, unknown>): {
  label: string;
  tone: TtsAsyncHistoryBadgeTone;
  title?: string;
} {
  if (typeof p.parseError === "string" && p.parseError.trim()) {
    return { label: "创建失败", tone: "failed", title: p.parseError };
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
    return { label: "已完成", tone: "success", title: "已有 file_id，可下载" };
  }
  if (typeof p.taskId === "string" && p.taskId) {
    return {
      label: "未完成",
      tone: "neutral",
      title: "点击「刷新」查询官方任务状态",
    };
  }
  return { label: "—", tone: "neutral" };
}
