/** 视频 Agent（模板任务）查询响应解析，与官方 query/video_template_generation 对齐 */

import { fileServiceContentUrl } from "./fileServiceUrls";

export function pickAgentFileId(data: unknown): string | null {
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

/** 官方成功态可能返回 CDN 直链（约 9h 有效） */
export function pickAgentVideoUrl(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const o = data as Record<string, unknown>;
  const v = o.video_url;
  if (typeof v === "string" && /^https?:\/\//i.test(v.trim())) return v.trim();
  return null;
}

/** 预览 / 播放地址：优先 video_url，否则本机代理 file_id */
export function pickAgentPlayableUrl(data: unknown): string | null {
  const direct = pickAgentVideoUrl(data);
  if (direct) return direct;
  const fid = pickAgentFileId(data);
  return fid ? fileServiceContentUrl(fid, "video-agent.mp4") : null;
}

export function readAgentTaskStatus(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const o = data as Record<string, unknown>;
  const s = o.status;
  return s == null ? "" : String(s);
}
